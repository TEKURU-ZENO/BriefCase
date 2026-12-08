import { describe, expect, it } from "vitest";
import { verifyItems } from "../lib/verify";
import type { Item } from "../lib/schema";

function item(quote: string, label: Item["label"] = "confirmed"): Item {
  return { id: "item-1", slot: "Details", label, text: "A project detail", quote };
}

describe("verifyItems", () => {
  it.each([
    { name: "exact quote", request: "We need an online shop for our studio.", quote: "online shop", kind: "exact", start: 11, end: 22 },
    { name: "case normalization", request: "We NEED a DIGITAL BRAND.", quote: "digital brand", kind: "exact", start: 10, end: 23 },
    { name: "NFKC compatibility characters", request: "The Ｗｅｂｓｉｔｅ launches soon.", quote: "website", kind: "exact", start: 4, end: 11 },
    { name: "curly double quotes", request: "The client said “mobile app” today.", quote: 'said "mobile app"', kind: "exact", start: 11, end: 28 },
    { name: "curly apostrophes", request: "We’ll use the café’s existing logo.", quote: "We'll use the café's", kind: "exact", start: 0, end: 20 },
    { name: "extra quote spaces", request: "We need a member portal this year.", quote: "need   a\nmember portal", kind: "exact", start: 3, end: 23 },
    { name: "dash normalization", request: "An iOS–Android app for runners.", quote: "iOS-Android app", kind: "exact", start: 3, end: 18 },
    { name: "dropped comma uses near match", request: "Pages: Home, About, Contact.", quote: "Home About", kind: "near", start: 7, end: 18 },
    { name: "unclear valid quote also receives a match", request: "The scope is perhaps a member portal.", quote: "perhaps a member portal", inputLabel: "unclear", label: "unclear", kind: "exact", start: 13, end: 36 },
    { name: "invented phrase downgrades confirmed", request: "We need a booking page.", quote: "automated billing dashboard", kind: "unclear", downgraded: true },
    { name: "missing strips model quote", request: "We need a booking page.", quote: "invented requirement", inputLabel: "missing", label: "missing" },
    { name: "short quote rejected", request: "We need a booking page.", quote: "ok", kind: "unclear", downgraded: true },
    { name: "stop words only rejected", request: "We need a booking page.", quote: "the and for", kind: "unclear", downgraded: true },
    { name: "whole request quote rejected", request: "We need a booking page", quote: "We need a booking page", kind: "unclear", downgraded: true },
    { name: "Hinglish exact quote", request: "Humein café ke liye website chahiye.", quote: "café ke liye website", kind: "exact", start: 7, end: 27 },
    { name: "repeated phrase selects first occurrence", request: "A booking portal, then another booking portal.", quote: "booking portal", kind: "exact", start: 2, end: 16 },
    { name: "long quote allows a near match", request: "We need an elegant online reservation platform for our small restaurant.", quote: "We need an elegant online reservation platform for our small restautant", kind: "near", start: 0, end: 71 },
    { name: "unclear invalid quote is removed", request: "We are opening in May.", quote: "In October", inputLabel: "unclear", label: "unclear" },
    { name: "normalized whitespace maps to source span", request: "We need a\n\nnew member portal.", quote: "a new member", kind: "exact", start: 8, end: 21 },
    { name: "Unicode prefix keeps source offsets", request: "🍰 café needs a website.", quote: "café needs", kind: "exact", start: 3, end: 13 },
  ])("$name", ({ request, quote, inputLabel, label, kind, start, end, downgraded }) => {
    const result = verifyItems(request, [item(quote, (inputLabel as Item["label"]) ?? "confirmed")])[0];
    // Invalid quotes from confirmed model output are downgraded by the verifier.
    expect(result.label).toBe(downgraded ? "unclear" : label ?? inputLabel ?? "confirmed");
    if (label === "missing") {
      expect(result.label).toBe("missing");
      expect(result.quote).toBeUndefined();
      expect(result.quoteMatch).toBeUndefined();
      return;
    }
    if (kind === "unclear") {
      expect(result.label).toBe("unclear");
      expect(result.quote).toBeUndefined();
      if (downgraded) expect(result.downgraded).toBe(true);
      return;
    }
    if (!kind) {
      expect(result.quote).toBeUndefined();
      return;
    }
    expect(result.quoteMatch).toEqual({ start, end, kind });
  });

});
