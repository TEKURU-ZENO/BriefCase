import type { Item } from "./schema";

/**
 * Scope-change check. Compares a later client message against the agreed brief (the
 * confirmed items) and flags things that were not agreed: new deliverables, pages,
 * features, integrations or platforms, and a changed deadline or budget. Every flag
 * quotes a verbatim span of the new message and names the brief line it affects.
 * Nothing here changes the brief; the caller decides what to accept.
 */

export type ScopeFlagKind =
  | "new_deliverable" | "new_page" | "new_feature" | "new_integration" | "new_platform"
  | "changed_deadline" | "changed_budget";

export type ScopeFlag = {
  kind: ScopeFlagKind;
  slot: string;
  quote: string;
  briefValue?: string;
  note: string;
};

export type BriefLine = { slot: string; value: string };

const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DATE = new RegExp(
  `\\b(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?` +
  `|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})(?:,?\\s+\\d{4})?` +
  `|\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b|\\b\\d{4}-\\d{2}-\\d{2}\\b`, "i");
const MONEY = /(?:₹|\$|£|€|\b(?:rs\.?|inr|usd)\b)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|lakh(?:s)?))?/i;

// Disjoint keyword sets. Each matched token maps to exactly one addition kind + brief slot.
type Category = { kind: Exclude<ScopeFlagKind, "changed_deadline" | "changed_budget">; slot: string; terms: string[] };
const categories: Category[] = [
  { kind: "new_integration", slot: "forms_integrations", terms: ["hubspot", "salesforce", "stripe", "paypal", "razorpay", "whatsapp", "instagram", "facebook pixel", "mailchimp", "klaviyo", "zapier", "calendly", "intercom", "twilio", "shopify", "quickbooks", "google analytics", "payment gateway", "newsletter signup", "contact form", "booking form", "live chat"] },
  { kind: "new_platform", slot: "platforms", terms: ["ios", "android", "apple watch", "wear os", "ipad", "desktop app", "windows app", "macos app"] },
  { kind: "new_feature", slot: "scope_boundaries", terms: ["login", "sign in", "user accounts", "dashboard", "admin panel", "search", "chat", "messaging", "push notifications", "notifications", "calendar", "map", "maps", "analytics", "reviews", "ratings", "wishlist", "multi-language", "multilingual", "dark mode", "blog", "forum", "membership", "subscription", "loyalty"] },
  { kind: "new_page", slot: "page_count", terms: ["careers page", "pricing page", "gallery page", "faq page", "team page", "testimonials page", "blog page", "shop page", "events page", "pricing", "careers", "gallery", "testimonials"] },
  { kind: "new_deliverable", slot: "deliverables", terms: ["mobile app", "landing page", "logo", "brand guidelines", "style guide", "e-commerce", "ecommerce", "online store", "booking system", "newsletter", "email templates", "social media kit", "print collateral"] },
];

function norm(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

function sentences(message: string): string[] {
  return message.split(/[.?!\n]+/).map((part) => part.trim()).filter(Boolean);
}

/** The verbatim sentence that contains a token, so each flag quotes the real message. */
function quoteFor(message: string, token: string): string | undefined {
  const target = norm(token);
  return sentences(message).find((sentence) => norm(sentence).includes(target));
}

function briefMap(brief: BriefLine[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of brief) if (!map.has(line.slot)) map.set(line.slot, line.value);
  return map;
}

/** Confirmed analysis items become the agreed brief lines the check compares against. */
export function briefFromItems(items: Item[]): BriefLine[] {
  return items
    .filter((item) => item.label === "confirmed")
    .map((item) => ({ slot: item.slot, value: item.text }));
}

export function checkScope(brief: BriefLine[], message: string): ScopeFlag[] {
  const confirmed = briefMap(brief);
  const agreedText = norm(brief.map((line) => `${line.slot} ${line.value}`).join(" "));
  const flags: ScopeFlag[] = [];
  const seen = new Set<string>();

  const add = (flag: ScopeFlag) => {
    const key = `${flag.kind}:${flag.slot}:${norm(flag.quote)}`;
    if (seen.has(key)) return;
    seen.add(key);
    flags.push(flag);
  };

  // Additions: a specific term in the message that the agreed brief never mentions.
  for (const category of categories) {
    for (const term of category.terms) {
      const pattern = new RegExp(`(?<![\\w-])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, "i");
      if (!pattern.test(message)) continue;
      if (agreedText.includes(norm(term))) continue;
      const quote = quoteFor(message, term);
      if (!quote) continue;
      add({ kind: category.kind, slot: category.slot, quote, note: `Not in the agreed ${category.slot.replace(/_/g, " ")}.` });
    }
  }

  // Changed deadline: a date in the message that differs from the agreed deadline.
  const messageDate = DATE.exec(message)?.[0]?.trim();
  const briefDate = confirmed.get("deadline") ? DATE.exec(confirmed.get("deadline") as string)?.[0]?.trim() : undefined;
  if (messageDate && briefDate && norm(messageDate) !== norm(briefDate)) {
    const quote = quoteFor(message, messageDate) ?? messageDate;
    add({ kind: "changed_deadline", slot: "deadline", quote, briefValue: confirmed.get("deadline"), note: `Agreed deadline was ${briefDate}.` });
  }

  // Changed budget: an amount in the message that differs from the agreed budget.
  const messageMoney = MONEY.exec(message)?.[0]?.trim();
  const briefMoney = confirmed.get("budget") ? MONEY.exec(confirmed.get("budget") as string)?.[0]?.trim() : undefined;
  if (messageMoney && briefMoney && norm(messageMoney) !== norm(briefMoney)) {
    const quote = quoteFor(message, messageMoney) ?? messageMoney;
    add({ kind: "changed_budget", slot: "budget", quote, briefValue: confirmed.get("budget"), note: `Agreed budget was ${briefMoney}.` });
  }

  return flags;
}
