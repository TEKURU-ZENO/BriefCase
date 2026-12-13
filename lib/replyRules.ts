import type { Item, ProposedChange } from "./schema";
import { verifyReplyProposals } from "./replyPipeline";

/**
 * Keyless reply loop. Runs deterministic extractors over a client reply and, for each
 * still-open item (unclear or missing) whose slot gets a grounded match, proposes a
 * change that quotes a verbatim span of the reply. Nothing is applied here: every
 * candidate is re-verified against the reply by verifyReplyProposals before it is shown.
 */

const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

type Candidate = { newLabel: "confirmed" | "unclear"; newText: string; quote: string };

// Clauses are split only on sentence ends and comma-joined connectors, never on a bare
// "and"/"aur", so phrases such as "own the domain and our developer manages hosting" stay whole.
const CLAUSE_SPLIT = /[.?!\n]+|;|,\s+(?:and|but|or|aur|lekin|ya)\s+/i;

function clauses(reply: string): string[] {
  return reply.split(CLAUSE_SPLIT).map((part) => part.trim()).filter(Boolean);
}

function tidy(clause: string): string {
  return clause.replace(/^(?:and|but|so|also|please|then|aur)\s+/i, "").trim();
}

/** First reply clause that matches a trigger becomes a grounded, quotable confirmation. */
function clauseMatcher(trigger: RegExp) {
  return (reply: string): Candidate | undefined => {
    for (const clause of clauses(reply)) {
      if (trigger.test(clause)) return { newLabel: "confirmed", newText: tidy(clause), quote: clause };
    }
    return undefined;
  };
}

function firstMatch(reply: string, pattern: RegExp): string | undefined {
  const match = pattern.exec(reply);
  return match?.[0];
}

function trimAmount(value: string): string {
  return value.trim().replace(/[.,;:]+$/, "");
}

function budgetMatch(reply: string): Candidate | undefined {
  const currency = firstMatch(reply, /(?:₹|\$|£|€|\b(?:rs\.?|inr|usd)\b)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|lakh(?:s)?))?/i);
  if (currency) return { newLabel: "confirmed", newText: trimAmount(currency), quote: trimAmount(currency) };
  const bare = firstMatch(reply, /\b\d[\d,]*(?:\.\d+)?\s?(?:k|lakh(?:s)?)\b/i);
  if (bare) return { newLabel: "unclear", newText: trimAmount(bare), quote: trimAmount(bare) };
  return undefined;
}

function deadlineMatch(reply: string): Candidate | undefined {
  const span = firstMatch(reply, new RegExp(
    `\\b(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?` +
    `|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})(?:,?\\s+\\d{4})?` +
    `|\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b|\\b\\d{4}-\\d{2}-\\d{2}\\b` +
    `|\\bin\\s+\\d+\\s+(?:weeks?|days?|months?)\\b`, "i"));
  return span ? { newLabel: "confirmed", newText: span.trim(), quote: span.trim() } : undefined;
}

function pageCountMatch(reply: string): Candidate | undefined {
  const span = firstMatch(reply, /\b(?:\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?\s*pages?\b/i);
  return span ? { newLabel: "confirmed", newText: span.trim(), quote: span.trim() } : undefined;
}

function platformsMatch(reply: string): Candidate | undefined {
  const span = firstMatch(reply, /\bboth platforms\b|\b(?:ios|android|web)\b(?:\s+(?:and|&|\/)\s+(?:ios|android|web))?/i);
  return span ? { newLabel: "confirmed", newText: span.trim(), quote: span.trim() } : undefined;
}

// Slot key -> matcher. Structured slots use a tight span; the rest quote the whole clause.
const matchers: Record<string, (reply: string) => Candidate | undefined> = {
  budget: budgetMatch,
  deadline: deadlineMatch,
  page_count: pageCountMatch,
  platforms: platformsMatch,
  goal_audience: clauseMatcher(/\b(?:audience|users? are|customers? are|target(?:ing)?|(?:website|site|app|project|it)\s+is\s+for|it'?s\s+for|aimed at)\b/i),
  scope_boundaries: clauseMatcher(/\b(?:in scope|out of scope|scope|first release|first phase|only|just|phase (?:1|one)|mvp|minimum)\b/i),
  content_owner: clauseMatcher(/\b(?:we(?:'ll| will)? (?:provide|supply|write|send)|will (?:provide|supply|write)|provide the (?:copy|content|photos|text|images)|hum (?:denge|dengi)|denge|you (?:write|supply))\b/i),
  approval_signoff: clauseMatcher(/\b(?:approv\w*|sign-?off|will review|reviews? each|final say|decision maker)\b/i),
  revisions: clauseMatcher(/\b(?:revisions?|rounds? of revisions?|feedback rounds?|\d+\s+rounds?)\b/i),
  hosting_domain: clauseMatcher(/\b(?:hosting|hosted|\bhost\b|domain|dns|server|deploy|vercel|netlify)\b/i),
  seo: clauseMatcher(/\b(?:seo|search setup|search visibility|search engine|ranking?|keywords?|\bsearch\b)\b/i),
  forms_integrations: clauseMatcher(/\b(?:forms?|booking|checkout|payments?|newsletter|hubspot|whatsapp|instagram|stripe|mailchimp|zapier|calendly|crm|integrat\w*|api)\b/i),
  login: clauseMatcher(/\b(?:sign ?in|log ?in|login|authenticat\w*|accounts?|sso|oauth|apple or google|magic link)\b/i),
  offline: clauseMatcher(/\b(?:offline|without (?:an? )?internet|no (?:internet )?connection|work without)\b/i),
  backend_data: clauseMatcher(/\b(?:backend|database|firebase|supabase|postgres|mysql|mongo|store\b|save\b|data\b|api\b|server|aws|cloud)\b/i),
  store_publishing: clauseMatcher(/\b(?:app store|google play|play store|publish\w*|submission|testflight|release to)\b/i),
};

function normalizeSlot(slot: string): string {
  return slot.trim().toLowerCase().replace(/[\s_-]+/g, "_");
}

/**
 * Propose grounded changes for a reply without any model call. Only still-open items are
 * eligible, and each proposal is verified against the reply before it is returned.
 */
export function proposeReplyChangesFromRules(reply: string, items: Item[]): ProposedChange[] {
  const eligible = items.filter((item) => item.label === "unclear" || item.label === "missing");
  const candidates: ProposedChange[] = [];
  const seenSlots = new Set<string>();
  for (const item of eligible) {
    const key = normalizeSlot(item.slot);
    if (seenSlots.has(key)) continue;
    const matcher = matchers[key];
    const found = matcher?.(reply);
    if (!found) continue;
    seenSlots.add(key);
    candidates.push({ itemId: item.id, slot: item.slot, newLabel: found.newLabel, newText: found.newText, quote: found.quote });
  }
  return verifyReplyProposals(reply, eligible, candidates);
}
