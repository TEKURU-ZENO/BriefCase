import type { Analysis } from "./schema";
import { slotDefinition } from "./slotRules";

export type QuestionTone = "friendly" | "formal";

function formalize(question: string): string {
  if (/^(would you please clarify|could you please clarify):/i.test(question)) return question;
  return `Would you please clarify: ${question}`;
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
