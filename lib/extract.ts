import type { Item } from "./schema";

type Extractor = { slot: string; pattern: RegExp; label?: "confirmed" | "unclear"; whyUnclear?: string };

const months = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const weekdays = "mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";
const amount = "\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakh(?:s)?)";
const numericAmount = "\\d[\\d,]*(?:\\.\\d+)?(?:\\s?(?:k|lakh(?:s)?))?";

const extractors: Extractor[] = [
  { slot: "deliverables", pattern: /\b(?:landing\s+page|website|site|app|logo|dashboard|store|portfolio)\b/gi },
  { slot: "budget", pattern: /(?:₹|\$|£|€|\b(?:rs\.?|inr|usd)\b)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|lakh(?:s)?))?/gi },
  { slot: "budget", pattern: new RegExp(`\\b${amount}\\b|\\bbudget\\s+(?:is|of)\\s+(?:(?:around|approximately|about)\\s+)?(${numericAmount})`, "gi"), label: "unclear", whyUnclear: "Currency not stated" },
  { slot: "deadline", pattern: new RegExp(`\\b(?:${months})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|\\b\\d{4}-\\d{2}-\\d{2}|\\b(?:${weekdays})\\b|\\bby\\s+(?:${months}\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|\\d{4}-\\d{2}-\\d{2}|(?:${weekdays}))|\\bin\\s+\\d+\\s+(?:weeks?|days?)`, "gi") },
  { slot: "page_count", pattern: /\b\d{1,3}\s*[- ]?\s*pages?\b/gi },
  { slot: "page_count", pattern: /\b(?:home|about|contact)(?:\s*[,/&]\s*(?:home|about|contact))+(?:\s+pages?)?\b/gi },
  { slot: "forms_integrations", pattern: /\b(?:online\s+orders?(?:\s+form)?|orders?|payments?|booking|checkout|contact\s+forms?|newsletter|login|(?:instagram|whatsapp)\s+links?)\b/gi },
  { slot: "platforms", pattern: /\b(?:ios|android|web|both)\b/gi },
  { slot: "content_owner", pattern: /\b(?:we\s+will\s+(?:provide|supply)|you\s+write|copy\s+ready)\b/gi },
];

/** Extract only explicit, deterministic phrases. Every result retains its source quote for verification. */
export function extractItems(requestText: string): Item[] {
  const output: Item[] = [];
  for (const extractor of extractors) {
    for (const match of requestText.matchAll(extractor.pattern)) {
      const quote = match[1] ?? match[0];
      const start = (match.index ?? 0) + (match[1] ? match[0].lastIndexOf(match[1]) : 0);
      const currency = extractor.slot === "budget" && /(?:₹|\$|£|€|\b(?:rs\.?|inr|usd)\b)/i.test(quote);
      // Suppress amount-only matches when the same amount already carries a currency marker.
      if (extractor.slot === "budget" && !currency && output.some((item) => item.slot === "budget" && item.quote && item.quote.includes(quote))) continue;
      const label = extractor.slot === "budget" && currency ? "confirmed" : extractor.label ?? "confirmed";
      output.push({
        id: `extract-${extractor.slot}-${start}`,
        slot: extractor.slot,
        label,
        text: quote,
        quote,
        ...(label === "unclear" && extractor.whyUnclear ? { whyUnclear: extractor.whyUnclear } : {}),
      });
    }
  }
  // One representative source phrase per slot keeps the limited-mode brief readable.
  const bySlot = new Map<string, Item>();
  for (const item of output) if (!bySlot.has(item.slot)) bySlot.set(item.slot, item);
  return [...bySlot.values()];
}
