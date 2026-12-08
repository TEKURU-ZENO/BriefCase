import type { Item } from "./schema";
import type { RedactedText } from "./redact";

export type QuoteMatch = { start: number; end: number; kind: "exact" | "near" };
export type VerifiedItem = Item & { quoteMatch?: QuoteMatch; downgraded?: boolean };

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "in", "is", "it", "of", "on", "or", "the", "to", "with",
  "hai", "hain", "ka", "ke", "ki", "ko", "mein", "se", "aur", "hum", "humein", "chahiye", "hai", "nahi",
]);
const DASHES = /[‐‑‒–—―−]/g;
const SINGLE_QUOTES = /[‘’‚‛]/g;
const DOUBLE_QUOTES = /[“”„‟]/g;

type NormalizedText = { value: string; starts: number[]; ends: number[] };

function normalizeWithOffsets(input: string): NormalizedText {
  let value = "";
  const starts: number[] = [];
  const ends: number[] = [];
  const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(input);

  for (const { segment, index } of segments) {
    const end = index + segment.length;
    let normalized = segment.normalize("NFKC").toLowerCase()
      .replace(SINGLE_QUOTES, "'")
      .replace(DOUBLE_QUOTES, '"')
      .replace(DASHES, "-");
    for (const part of normalized) {
      if (/\s/u.test(part)) {
        if (value && value[value.length - 1] !== " ") {
          value += " ";
          starts.push(index);
          ends.push(end);
        } else if (value) {
          ends[ends.length - 1] = end;
        }
      } else {
        value += part;
        for (let i = 0; i < part.length; i += 1) {
          starts.push(index);
          ends.push(end);
        }
      }
    }
  }

  if (value.endsWith(" ")) {
    value = value.slice(0, -1);
    starts.pop();
    ends.pop();
  }
  return { value, starts, ends };
}

function isRejectedQuote(normalizedQuote: string, normalizedRequest: string): boolean {
  if (normalizedQuote.length < 3 || normalizedQuote === normalizedRequest) return true;
  const words = normalizedQuote.match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.length === 0 || words.every((word) => STOP_WORDS.has(word));
}

function levenshteinWithin(left: string, right: string, limit: number): number {
  if (Math.abs(left.length - right.length) > limit) return limit + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    let rowMinimum = i;
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost);
      rowMinimum = Math.min(rowMinimum, current[j]);
    }
    if (rowMinimum > limit) return limit + 1;
    previous = current;
  }
  return previous[right.length];
}

function locateQuote(request: string, quote: string): QuoteMatch | undefined {
  const source = normalizeWithOffsets(request);
  const target = normalizeWithOffsets(quote);
  const needle = target.value;
  if (isRejectedQuote(needle, source.value)) return undefined;

  const exactIndex = source.value.indexOf(needle);
  if (exactIndex >= 0) {
    return { start: source.starts[exactIndex], end: source.ends[exactIndex + needle.length - 1], kind: "exact" };
  }

  const limit = needle.length < 40 ? 2 : 4;
  let best: { start: number; end: number; distance: number } | undefined;
  for (let start = 0; start < source.value.length; start += 1) {
    for (let delta = -limit; delta <= limit; delta += 1) {
      const length = needle.length + delta;
      if (length < 1 || start + length > source.value.length) continue;
      const candidate = source.value.slice(start, start + length);
      const distance = levenshteinWithin(needle, candidate, limit);
      if (distance <= limit && (!best || distance < best.distance || (distance === best.distance && start < best.start))) {
        best = { start, end: start + length, distance };
      }
    }
  }
  if (!best) return undefined;
  return { start: source.starts[best.start], end: source.ends[best.end - 1], kind: "near" };
}

/** Verify model quotes and map their normalized matches back to original request offsets. */
export function verifyItems(requestText: string, items: Item[]): VerifiedItem[] {
  return items.map((item) => {
    if (item.label === "missing") {
      const { quote: _quote, quoteMatch: _quoteMatch, downgraded: _downgraded, ...withoutQuote } = item as VerifiedItem;
      return withoutQuote;
    }

    const match = item.quote ? locateQuote(requestText, item.quote) : undefined;
    if (match) {
      const { downgraded: _downgraded, ...verified } = item as VerifiedItem;
      return { ...verified, quoteMatch: match };
    }

    const { quote: _quote, quoteMatch: _quoteMatch, ...withoutQuote } = item as VerifiedItem;
    if (item.label === "confirmed") {
      return { ...withoutQuote, label: "unclear", whyUnclear: "Source phrase not found in the request", downgraded: true };
    }
    return { ...withoutQuote, whyUnclear: item.whyUnclear || "Source phrase not found in the request" };
  });
}

/** Verify model output against its redacted view, then restore source quotes and offsets. */
export function verifyRedactedItems(originalText: string, redacted: RedactedText, items: Item[]): VerifiedItem[] {
  return items.map((item) => {
    if (item.label === "missing") return verifyItems(originalText, [item])[0];
    const maskedResult = verifyItems(redacted.text, [item])[0];
    const match = maskedResult.quoteMatch;
    if (!match || match.start >= redacted.starts.length || match.end < 1) {
      return verifyItems(originalText, [item])[0];
    }
    const start = redacted.starts[match.start];
    const end = redacted.ends[match.end - 1];
    if (start === undefined || end === undefined || end <= start) return verifyItems(originalText, [item])[0];
    return verifyItems(originalText, [{ ...maskedResult, quote: originalText.slice(start, end) }])[0];
  });
}

// Kept as a compatibility helper for callers that work with an Analysis object.
export function verifyAnalysis<T extends { projectType: string; items: Item[] }>(analysis: T, requestText: string) {
  return { ...analysis, items: verifyItems(requestText, analysis.items) };
}
