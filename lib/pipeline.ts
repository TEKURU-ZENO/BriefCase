import { analyze } from "./llm";
import { flagEnabled, type FlagSelection } from "./flags";
import { detectType } from "./detectType";
import { findVagueTerms } from "./vague";
import { analysisSchema, type Analysis, type Item } from "./schema";
import { completeSlotItems } from "./merge";
import { slotsFor, slotPrompt } from "./slotRules";
import { verifyItems, verifyRedactedItems } from "./verify";
import { redactWithOffsets, type RedactedText } from "./redact";

export type AnalysisMode = "ai" | "limited";
export type PipelineResult = { analysis: Analysis; mode: AnalysisMode };

function vagueItems(text: string): Item[] {
  return findVagueTerms(text).map((match, index) => ({
    id: `vague-${match.group}-${match.start}-${index}`,
    slot: match.slot,
    label: "unclear" as const,
    text: `“${match.term}” needs a little more definition.`,
    quote: match.term,
    whyUnclear: match.whyUnclear,
    question: match.question,
  }));
}

function addSlotRules(analysis: Analysis, text: string, flags?: FlagSelection, redacted?: RedactedText): Analysis {
  const items = [...analysis.items, ...vagueItems(text)];
  const verified = flagEnabled("VERIFY", flags)
    ? { ...analysis, items: redacted ? verifyRedactedItems(text, redacted, items) : verifyItems(text, items) }
    : { ...analysis, items: items.map(({ quoteMatch: _match, downgraded: _downgraded, ...item }) => item) };
  return { ...verified, items: completeSlotItems(verified.items, verified.projectType, slotsFor(verified.projectType)) };
}

function verifyIfEnabled(analysis: Analysis, text: string, flags?: FlagSelection, redacted?: RedactedText): Analysis {
  if (flagEnabled("VERIFY", flags)) return { ...analysis, items: redacted ? verifyRedactedItems(text, redacted, analysis.items) : verifyItems(text, analysis.items) };
  return { ...analysis, items: analysis.items.map(({ quoteMatch: _match, downgraded: _downgraded, ...item }) => item) };
}

function rulesOnly(text: string, flags?: FlagSelection): Analysis {
  const projectType = detectType(text);
  const words = text.match(/\S+/g) ?? [];
  const items: Item[] = [];
  if (words.length) {
    const excerpt = words.slice(0, 24).join(" ");
    items.push({ id: "request-summary", slot: "Request summary", label: "confirmed", text: excerpt, quote: excerpt });
  }
  const analysis = { projectType, items };
  if (flagEnabled("SCHEMA_SLOTS", flags)) return addSlotRules(analysis, text, flags);

  const definitions = slotsFor(projectType);
  const withMissing = {
    ...analysis,
    items: [
      ...items,
      ...definitions.map((definition, index) => ({
        id: `missing-${definition.slot}-${index}`,
        slot: definition.slot,
        label: "missing" as const,
        text: "To be confirmed",
      })),
    ],
  };
  return verifyIfEnabled(withMissing, text, flags);
}

/** Shared request analysis used by both the HTTP endpoint and offline evaluation. */
export async function analyzeRequest(text: string, flags?: FlagSelection, signal?: AbortSignal): Promise<PipelineResult> {
  const schemaSlotsEnabled = flagEnabled("SCHEMA_SLOTS", flags);
  if (!process.env.OPENAI_API_KEY && !process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return { analysis: rulesOnly(text, flags), mode: "limited" };
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      if (signal?.aborted) throw signal.reason;
      const redacted = redactWithOffsets(text);
      const modelResult = analysisSchema.parse(await analyze(redacted.text, schemaSlotsEnabled ? slotPrompt() : undefined, signal));
      const projectType = schemaSlotsEnabled ? detectType(text, modelResult.projectType) : modelResult.projectType;
      const result = { ...modelResult, projectType };
      const analysis = schemaSlotsEnabled
        ? addSlotRules(result, text, flags, redacted)
        : verifyIfEnabled(result, text, flags, redacted);
      return { analysis, mode: "ai" };
    } catch {
      // One schema/model retry, followed by the same rules-only fallback as the API.
      if (signal?.aborted) throw signal.reason;
    }
  }

  return { analysis: rulesOnly(text, flags), mode: "limited" };
}
