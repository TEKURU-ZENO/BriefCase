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

/** Deterministic hints only. These findings remain unclear until a person confirms them. */
export function detectRuleItems(requestText: string): Item[] {
  return detectors.flatMap(({ slot, pattern }) => {
    const budgetAmount = slot === "budget"
      ? /(?:[$£€₹]\s?\d[\d,]*(?:\.\d+)?\s*(?:k|lakh(?:s)?|l)?|\b\d[\d,]*(?:\.\d+)?\s*(?:k|lakh(?:s)?)\b)/i.exec(requestText)
      : null;
    const match = budgetAmount ?? pattern.exec(requestText);
    if (!match || match.index === undefined) return [];
    const quote = match[0];
    return [{
      id: `rule-${slot}-${match.index}`,
      slot,
      label: "unclear" as const,
      text: "Detected by rules, please confirm",
      quote,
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
