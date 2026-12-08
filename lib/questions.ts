import type { Analysis } from "./schema";
import { slotDefinition } from "./slotRules";

export type QuestionTone = "friendly" | "formal";

function formalize(question: string): string {
  const trimmed = question.trim().replace(/[?!.]+$/, "");
  const lowerFirst = (value: string) => value.length ? value[0].toLowerCase() + value.slice(1) : value;
  if (/^what\b/i.test(trimmed)) return `Could you please let us know ${lowerFirst(trimmed)}?`;
  if (/^who\b/i.test(trimmed)) return `Could you please let us know ${lowerFirst(trimmed.slice(4))}?`;
  if (/^how\b/i.test(trimmed)) return `Could you please share ${lowerFirst(trimmed.slice(4))}?`;
  if (/^(do|does|did|is|are|was|were|will|would|can|could|has|have)\b/i.test(trimmed)) {
    return `Could you please confirm whether ${lowerFirst(trimmed)}?`;
  }
  return `Could you please share a little more about ${lowerFirst(trimmed)}?`;
}

function questionFor(analysis: Analysis, item: Analysis["items"][number], schemaSlotsEnabled: boolean): string {
  return item.question || (schemaSlotsEnabled ? slotDefinition(analysis.projectType, item.slot)?.questionTemplate : undefined) ||
    (item.label === "missing" ? `What should we know about ${item.slot.replaceAll("_", " ")}?` : `Could you clarify ${item.slot.replaceAll("_", " ")}?`);
}

function questionKey(question: string): string {
  return question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Priority 1 comes first; identical questions from different items are merged. */
export function buildQuestions(analysis: Analysis, tone: QuestionTone = "friendly", schemaSlotsEnabled = true): string[] {
  const ranked = analysis.items
    .filter((item) => item.label === "unclear" || item.label === "missing")
    .map((item, index) => ({
      question: questionFor(analysis, item, schemaSlotsEnabled),
      priority: schemaSlotsEnabled ? slotDefinition(analysis.projectType, item.slot)?.priority ?? 3 : 3,
      index,
    }))
    .sort((a, b) => a.priority - b.priority || a.index - b.index);

  const unique = new Set<string>();
  const questions: string[] = [];
  for (const entry of ranked) {
    const question = tone === "formal" ? formalize(entry.question) : entry.question;
    const key = questionKey(entry.question);
    if (!key || unique.has(key)) continue;
    unique.add(key);
    questions.push(question);
  }
  return questions;
}
