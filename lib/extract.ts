import type { Item } from "./schema";

type Extractor = { slot: string; pattern: RegExp; label?: "confirmed" | "unclear"; whyUnclear?: string; question?: string };

const months = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const weekdays = "mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";
const amount = "\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakh(?:s)?)";
const numericAmount = "\\d[\\d,]*(?:\\.\\d+)?(?:\\s?(?:k|lakh(?:s)?))?";
const wordNum = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve";
const units = "days?|weeks?|months?|hours?";

const extractors: Extractor[] = [
  { slot: "deliverables", pattern: /\b(?:landing\s+page|website|web\s+app|site|app|logo|branding|dashboard|store|e-?commerce|portfolio|calculator)\b/gi },
  { slot: "budget", pattern: /(?:₹|\$|£|€|\b(?:rs\.?|inr|usd)\b)\s?\d(?:[\d,]*\d)?(?:\.\d+)?(?:\s?(?:k|lakh(?:s)?))?/gi },
  { slot: "budget", pattern: new RegExp(`\\b${amount}\\b|\\bbudget\\s+(?:is|of)\\s+(?:(?:around|approximately|about)\\s+)?(${numericAmount})`, "gi"), label: "unclear", whyUnclear: "Currency not stated", question: "What is the budget, and in which currency?" },
  // Explicit dates, weekdays, word-number and bounded durations ("within seven days", "four to six weeks", "by tomorrow morning").
  { slot: "deadline", pattern: new RegExp(
    `\\b(?:${months})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?` +
    `|\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|\\b\\d{4}-\\d{2}-\\d{2}` +
    `|\\bby\\s+(?:(?:${months})\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|\\d{4}-\\d{2}-\\d{2}|(?:${weekdays})|tomorrow(?:\\s+morning)?|tonight|today|end\\s+of\\s+(?:day|week|month)|next\\s+(?:week|month))` +
    `|\\b(?:in|within|under|less\\s+than|about|around|over\\s+the\\s+next)\\s+(?:${wordNum}|\\d+)\\s+(?:${units})` +
    `|\\b(?:${wordNum}|\\d+)\\s+to\\s+(?:${wordNum}|\\d+)\\s+(?:${units})` +
    `|\\b(?:${wordNum}|\\d+)\\s+(?:${units})\\b` +
    `|\\btomorrow(?:\\s+morning)?\\b|\\btonight\\b|\\b(?:${weekdays})\\b`, "gi") },
  { slot: "page_count", pattern: /\b(?:\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?\s*(?:to|-)?\s*(?:\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)?\s*[- ]?\s*pages?\b/gi },
  { slot: "page_count", pattern: /\b(?:home|about|contact|menu|services)(?:\s*[,/&]\s*(?:home|about|contact|menu|services))+(?:\s+pages?)?\b/gi },
  { slot: "forms_integrations", pattern: /\b(?:online\s+orders?(?:\s+form)?|orders?|payments?|booking|checkout|contact\s+forms?|forms?|newsletter|login|sign[\s-]?up|track\s+(?:visits?|clicks?|visitors?)|analytics|emails?\s+(?:them\s+)?an?\s+\w+|email\s+alerts?|notifications?|(?:instagram|whatsapp)\s+links?)\b/gi },
  { slot: "platforms", pattern: /\b(?:ios|android|web|both)\b/gi },
  // Who supplies content: an explicit statement that copy/content is provided or ready, or that the freelancer writes it.
  { slot: "content_owner", pattern: /\b(?:we(?:'ll| will)?\s+(?:provide|supply|write|send)|you\s+write|copy\s+ready|we\s+have\s+the\s+(?:copy|content|text)|write\s+(?:the\s+|baseline\s+|basic\s+)?copy|add\s+content\s+over\s+time)\b|\b(?:copy|content|text|wireframes?)\b[^.]{0,60}?\b(?:is|are)\s+ready\b/gi },
  // Audience or goal, only on an explicit cue, so an unstated audience stays missing.
  { slot: "goal_audience", pattern: /\b(?:target\s+audience|audience)\s+(?:is|are|:)\s+[a-z0-9][\w\s,'’-]{2,46}|\b(?:aimed\s+at|targeting|designed\s+for|built\s+for|geared\s+(?:to|towards?))\s+[a-z0-9][\w\s,'’-]{2,46}|\b(?:the\s+)?goal\s+is\s+to\s+[a-z0-9][\w\s,'’-]{2,46}/gi },
  // Scope cues: feature lists, phased scope, and explicit boundaries (what is excluded).
  { slot: "scope_boundaries", pattern: /\b(?:in\s+scope|out\s+of\s+scope|scope\s+(?:is|includes)|first\s+(?:release|phase)|phase\s+(?:1|one)|mvp|minimum\s+viable|must\s+(?:include|have|support)|should\s+(?:include|have|support)|needs?\s+(?:to\s+(?:include|have|support)|online\s+payments?|accounts?)|front[\s-]?end\s+\w*\s*only|back[\s-]?end\s+\w*\s*only|no\s+(?:forms?|databases?|backend|cms)|does\s+not\s+need|not\s+complex)\b/gi },
  { slot: "assets_brand", pattern: /\b(?:designs?|visuals?|brand(?:ing)?(?:\s+elements)?|mockups?|style\s+guide)\b[^.]{0,50}?\b(?:is|are)\s+ready\b|\bsupplied\s+designs?\b|\bdesign\s+assets?\b|\bwebsite\s+designs?\s+(?:are\s+)?ready\b|\bhave\s+(?:all\s+)?(?:my\s+|the\s+|a\s+)?(?:logo|brand(?:ing)?|website\s+designs?|designs?|visuals?|mockups?|mood\s+boards?|reference\s+material)\b/gi },
  { slot: "responsive_support", pattern: /\b(?:responsive|mobile[\s-]?friendly|cross[\s-]?device)\b|\b(?:works?|looks?\s+good|work\s+well)\s+on\s+(?:mobile|phones?|desktop)\b|\bon\s+(?:mobile|phones?)\s+and\s+desktop\b/gi },
  { slot: "seo", pattern: /\bseo\b|\bsearch\s+engine\s+optimi[sz]ation\b|\bsearch\s+visibility\b/gi },
  { slot: "hosting_domain", pattern: /\b(?:hosting|hosted|\bhost\b|domain|dns|deploy(?:ment)?)\b/gi },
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
        ...(label === "unclear" && extractor.question ? { question: extractor.question } : {}),
      });
    }
  }
  // One representative source phrase per slot keeps the limited-mode brief readable.
  const bySlot = new Map<string, Item>();
  for (const item of output) if (!bySlot.has(item.slot)) bySlot.set(item.slot, item);
  return [...bySlot.values()];
}
