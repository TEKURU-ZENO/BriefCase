import type { Analysis } from "./schema";
import { slotDefinition } from "./slotRules";

export type QuestionTone = "friendly" | "formal";

const formalTemplates: Record<string, string> = {
  goal_audience: "Could you please share the primary goal and intended audience?",
  deliverables: "Could you please outline the deliverables you would like included?",
  scope_boundaries: "Could you please clarify what is in scope and out of scope?",
  deadline: "Could you please share your target date?",
  budget: "Could you please share your budget range?",
  content_owner: "Could you please confirm who will supply the content?",
  assets_brand: "Could you please share any brand guidelines, imagery, or references?",
  approval_signoff: "Could you please confirm who will review and approve the work?",
  revisions: "Could you please indicate how many feedback or revision rounds you expect?",
  definition_of_done: "Could you please describe the outcome that would make this project successful?",
  page_count: "Could you please indicate whether to plan for 1 to 3, 4 to 7, or 8 or more pages?",
  cms_editing: "Could you please confirm whether your team needs to edit pages after launch?",
  hosting_domain: "Could you please let us know whether you already have a domain and hosting provider?",
  forms_integrations: "Could you please describe the forms or integrations you need?",
  seo: "Could you please let us know which search visibility tasks you need included?",
  responsive_support: "Could you please confirm which devices and screen sizes we should support?",
  platforms: "Could you please confirm which mobile platforms the app should support?",
  login: "Could you please describe the sign-in or account access requirements?",
  backend_data: "Could you please outline the data and backend services the app needs?",
  store_publishing: "Could you please confirm whether app store submission is part of the work?",
  offline: "Could you please let us know whether the app needs to work offline?",
};

function formalize(question: string, slot: string): string {
  const normalizedSlot = slot.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (formalTemplates[normalizedSlot]) return formalTemplates[normalizedSlot];
  const subject = normalizedSlot.replaceAll("_", " ") || question.trim().replace(/[?!.]+$/, "");
  return `Could you please share a little more about ${subject}?`;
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
      slot: schemaSlotsEnabled ? slotDefinition(analysis.projectType, item.slot)?.slot ?? item.slot : item.slot,
      priority: schemaSlotsEnabled ? slotDefinition(analysis.projectType, item.slot)?.priority ?? 3 : 3,
      index,
    }))
    .sort((a, b) => a.priority - b.priority || a.index - b.index);

  const unique = new Set<string>();
  const questions: string[] = [];
  for (const entry of ranked) {
    const question = tone === "formal" ? formalize(entry.question, entry.slot) : entry.question;
    const key = questionKey(entry.question);
    if (!key || unique.has(key)) continue;
    unique.add(key);
    questions.push(question);
  }
  return questions;
}
