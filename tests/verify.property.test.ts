import { describe, it, expect } from "vitest";
import { verifyItems } from "../lib/verify";
import type { Item } from "../lib/schema";

// Deterministic PRNG so any failure is reproducible from the seed.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Lowercase, non-stopword content words so a word-boundary slice maps back
// to the request with no normalization drift.
const WORDS = [
  "build", "site", "logo", "shop", "blog", "page", "form", "login", "list",
  "menu", "card", "grid", "text", "note", "team", "plan", "goal", "date",
  "brand", "store", "price", "booking", "gallery", "contact", "launch",
];

const pick = <T,>(rng: () => number, arr: T[]) => arr[Math.floor(rng() * arr.length)];
const intBetween = (rng: () => number, lo: number, hi: number) =>
  lo + Math.floor(rng() * (hi - lo + 1));

type Expectation = "clean" | "garbage";

function makeCase(rng: () => number) {
  const wordCount = intBetween(rng, 5, 14);
  const words = Array.from({ length: wordCount }, () => pick(rng, WORDS));
  const request = words.join(" ");

  const items: Item[] = [];
  const expect: Expectation[] = [];

  const itemCount = intBetween(rng, 1, 4);
  for (let i = 0; i < itemCount; i += 1) {
    const roll = rng();
    if (roll < 0.1) {
      // missing item: never carries a verified quote
      items.push({ id: `m${i}`, slot: `slot${i}`, label: "missing", text: "missing detail" });
      expect.push("garbage");
      continue;
    }
    if (roll < 0.55) {
      // clean quote: a word-boundary slice strictly shorter than the whole request
      const maxLen = Math.max(1, wordCount - 1);
      const len = intBetween(rng, 1, maxLen);
      const start = intBetween(rng, 0, wordCount - len);
      const quote = words.slice(start, start + len).join(" ");
      items.push({ id: `c${i}`, slot: `slot${i}`, label: "confirmed", text: "confirmed detail", quote });
      expect.push("clean");
    } else {
      // garbage quote: digits only, which never appear in the request and
      // differ from every window by more than the edit limit
      const quote = "9".repeat(intBetween(rng, 6, 20));
      items.push({ id: `g${i}`, slot: `slot${i}`, label: "confirmed", text: "confirmed detail", quote });
      expect.push("garbage");
    }
  }

  return { request, items, expect };
}

describe("verifier property invariants (1,000 random cases)", () => {
  it("never confirms an item whose quote is not verified, and keeps offsets in bounds", () => {
    const rng = mulberry32(0x9e3779b9);
    for (let n = 0; n < 1000; n += 1) {
      const { request, items, expect: expectation } = makeCase(rng);
      const out = verifyItems(request, items);

      expect(out).toHaveLength(items.length);

      out.forEach((item, idx) => {
        const kind = expectation[idx];
        const original = items[idx];

        // Hard rule: a confirmed item must carry a verified, in-bounds quote match.
        if (item.label === "confirmed") {
          expect(item.quoteMatch, `case ${n} item ${idx} confirmed without match`).toBeDefined();
        }

        // Any quote match must point at a valid span of the request.
        if (item.quoteMatch) {
          const { start, end } = item.quoteMatch;
          expect(start).toBeGreaterThanOrEqual(0);
          expect(end).toBeGreaterThan(start);
          expect(end).toBeLessThanOrEqual(request.length);
        }

        // Missing items never gain a quote or a match.
        if (original.label === "missing") {
          expect(item.label).toBe("missing");
          expect(item.quote).toBeUndefined();
          expect(item.quoteMatch).toBeUndefined();
        }

        // A genuine substring quote must stay confirmed with an exact match
        // whose span reproduces the quote.
        if (kind === "clean") {
          expect(item.label, `case ${n} item ${idx} clean quote downgraded`).toBe("confirmed");
          expect(item.quoteMatch?.kind).toBe("exact");
          const span = request.slice(item.quoteMatch!.start, item.quoteMatch!.end);
          expect(span).toBe(original.quote);
        }

        // A garbage (digits-only) quote must never be confirmed.
        if (kind === "garbage" && original.label === "confirmed") {
          expect(item.label, `case ${n} item ${idx} garbage quote confirmed`).not.toBe("confirmed");
          expect(item.quoteMatch).toBeUndefined();
        }
      });
    }
  });
});
