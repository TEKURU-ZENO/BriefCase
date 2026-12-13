import { analyze } from "./llm";
import { flagEnabled, type FlagSelection } from "./flags";
import { detectType } from "./detectType";
import { findVagueTerms } from "./vague";
import { analysisSchema, type Analysis, type Item } from "./schema";
import { completeSlotItems } from "./merge";
import { slotsFor, slotPrompt } from "./slotRules";
import { verifyItems, verifyRedactedItems } from "./verify";
import { redactWithOffsets, type RedactedText } from "./redact";
import { addNotCheckedSlots, detectRuleItems } from "./rulesDetect";
import { extractItems } from "./extract";

export type AnalysisMode = "ai" | "limited";
export type PipelineResult = { analysis: Analysis; mode: AnalysisMode };

/** Keeps the first item per id so a term proposed by both the rule pass and the slot pass appears once. */
function dedupeById(items: Item[]): Item[] {
  const seen = new Set<string>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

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
  const items = dedupeById([...analysis.items, ...vagueItems(text)]);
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
  const extracted = verifyItems(text, extractItems(text));
  const extractedSlots = new Set(extracted.map((item) => item.slot));
  const detected = verifyItems(text, detectRuleItems(text)).filter((item) => !extractedSlots.has(item.slot));
  const vague = verifyItems(text, vagueItems(text));
  const ruleFindings = [...extracted, ...detected, ...vague];
  const rulesById = new Map(ruleFindings.map((item) => [item.id, item]));
  const analysis = { projectType, items: [...items, ...ruleFindings] };
  if (flagEnabled("SCHEMA_SLOTS", flags)) {
    const completed = addSlotRules(analysis, text, flags);
    return {
      ...completed,
      items: completed.items.map((item) => rulesById.has(item.id)
        ? { ...item, quote: rulesById.get(item.id)?.quote, quoteMatch: rulesById.get(item.id)?.quoteMatch }
        : item),
    };
  }

  const verified = verifyIfEnabled(analysis, text, flags);
  const withRulesVerified = {
    ...verified,
    items: verified.items.map((item) => rulesById.has(item.id)
      ? { ...item, quote: rulesById.get(item.id)?.quote, quoteMatch: rulesById.get(item.id)?.quoteMatch }
      : item),
  };
  return { ...withRulesVerified, items: addNotCheckedSlots(withRulesVerified.items, projectType) };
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
