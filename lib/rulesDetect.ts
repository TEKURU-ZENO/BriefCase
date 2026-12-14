import type { Analysis, Item } from "./schema";
import { slotsFor } from "./slotRules";

type ProjectType = Analysis["projectType"];

const months = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

const detectors: Array<{ slot: string; pattern: RegExp }> = [
  {
    slot: "budget",
    pattern: /(?:[$£€₹]\s?\d[\d,]*(?:\.\d+)?\s*(?:k|lakh(?:s)?|l)?|\b\d[\d,]*(?:\.\d+)?\s*(?:k|lakh(?:s)?)\b|\bbudget\b)/i,
  },
  {
    slot: "deadline",
    pattern: new RegExp(`\\b(?:by\\s+)?(?:${months})(?:\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\s+\\d{4})?\\b|\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b|\\b\\d{4}-\\d{2}-\\d{2}\\b|\\bin\\s+\\d+\\s+weeks?\\b`, "i"),
  },
  {
    slot: "page_count",
    pattern: /\b(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?\s*pages?\b|\b(?:home|menu|about|contact)(?:\s*(?:,|and|&)\s*(?:home|menu|about|contact))*\s+pages?\b|\b(?:home|menu|about|contact)\s+page\b/i,
  },
  {
    slot: "forms_integrations",
    pattern: /\b(?:(?:online|order|contact|payment)\s+){0,2}(?:forms?|payments?|login|booking)\b/i,
  },
  {
    slot: "platforms",
    pattern: /\b(?:ios|android|web)\b/i,
  },
];

/** Each detected slot carries a plain reason and a question so the reader is never left with a bare flag. */
const detectorMeta: Record<string, { text: string; whyUnclear: string; question: string }> = {
  budget: { text: "A budget is mentioned, but the amount or currency is not clear.", whyUnclear: "Amount or currency not stated.", question: "What is the budget, and in which currency?" },
  deadline: { text: "A timeframe is mentioned, but the exact date is not set.", whyUnclear: "Target date not stated.", question: "What exact date should we plan around?" },
  page_count: { text: "Pages are named, but the total count is not stated.", whyUnclear: "Pages named but the total is not stated.", question: "How many pages should the site have in total?" },
  forms_integrations: { text: "A form or integration is implied, but the details are not confirmed.", whyUnclear: "Integration details not confirmed.", question: "Which forms or integrations are in scope?" },
  platforms: { text: "A platform is mentioned, but the full set is not confirmed.", whyUnclear: "Supported platforms not confirmed.", question: "Which platforms must be supported?" },
};

/** Deterministic hints only. These findings remain unclear until a person confirms them. */
export function detectRuleItems(requestText: string): Item[] {
  return detectors.flatMap(({ slot, pattern }) => {
    const budgetAmount = slot === "budget"
      ? /(?:[$£€₹]\s?\d[\d,]*(?:\.\d+)?\s*(?:k|lakh(?:s)?|l)?|\b\d[\d,]*(?:\.\d+)?\s*(?:k|lakh(?:s)?)\b)/i.exec(requestText)
      : null;
    const match = budgetAmount ?? pattern.exec(requestText);
    if (!match || match.index === undefined) return [];
    const quote = match[0];
    const meta = detectorMeta[slot] ?? { text: "Detected by rules, please confirm.", whyUnclear: "Found by the rules engine and not yet confirmed.", question: "Could you confirm this detail?" };
    return [{
      id: `rule-${slot}-${match.index}`,
      slot,
      label: "unclear" as const,
      text: meta.text,
      quote,
      whyUnclear: meta.whyUnclear,
      question: meta.question,
    }];
  });
}

/** Slots outside the deterministic detector set are shown honestly when schema completion is off. */
export function addNotCheckedSlots(items: Item[], projectType: ProjectType): Item[] {
  const represented = new Set(items
    .filter((item) => item.label === "confirmed" || item.label === "unclear")
    .map((item) => item.slot));
  const definitions = slotsFor(projectType);
  return [
    ...items,
    ...definitions.flatMap((definition, index) => represented.has(definition.slot) ? [] : [{
      id: `not-checked-${definition.slot}-${index}`,
      slot: definition.slot,
      label: "not_checked" as const,
      text: "Not checked in limited mode",
      whyItMatters: definition.whyItMatters,
    }]),
  ];
}
