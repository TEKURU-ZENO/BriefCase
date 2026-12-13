import { describe, expect, it } from "vitest";
import { extractItems } from "../lib/extract";
import { verifyItems } from "../lib/verify";

function verified(text: string) {
  return verifyItems(text, extractItems(text));
}

describe("limited-mode deterministic extractors", () => {
  it("extracts project nouns as confirmed deliverables with source quotes", () => {
    const items = verified("Please build a landing page and logo");
    expect(items.find((item) => item.slot === "deliverables")).toMatchObject({ label: "confirmed", quote: "landing page", quoteMatch: { kind: "exact" } });
  });

  it("confirms currency budgets and leaves currency-free amounts unclear", () => {
    expect(verified("Budget: ₹40,000").find((item) => item.slot === "budget")).toMatchObject({ label: "confirmed", quote: "₹40,000" });
    expect(verified("Budget is around 40k").find((item) => item.slot === "budget")).toMatchObject({ label: "unclear", quote: "40k", whyUnclear: "Currency not stated" });
    expect(verified("Budget is 40000").find((item) => item.slot === "budget")).toMatchObject({ label: "unclear", quote: "40000", whyUnclear: "Currency not stated" });
  });

  it("confirms explicit dates, weekdays, and durations", () => {
    const items = verified("Deliver by Friday or in 2 weeks");
    expect(items.find((item) => item.slot === "deadline")).toMatchObject({ label: "confirmed", quote: "by Friday", quoteMatch: { kind: "exact" } });
  });

  it("confirms page counts and named page lists", () => {
    expect(verified("Create 5 pages").find((item) => item.slot === "page_count")).toMatchObject({ label: "confirmed", quote: "5 pages" });
    expect(verified("Pages: Home, About, Contact").find((item) => item.slot === "page_count")).toMatchObject({ label: "confirmed", quote: "Home, About, Contact" });
  });

  it("confirms an explicit audience cue but leaves an unstated audience out", () => {
    expect(verified("The audience is local families and office workers").find((item) => item.slot === "goal_audience"))
      .toMatchObject({ label: "confirmed", quote: "audience is local families and office workers" });
    expect(verified("Build a modern website quickly").find((item) => item.slot === "goal_audience")).toBeUndefined();
  });

  it("confirms explicit scope cues only", () => {
    expect(verified("The site must include a booking system").find((item) => item.slot === "scope_boundaries"))
      .toMatchObject({ label: "confirmed", quote: "must include" });
    expect(verified("Please build a clean website").find((item) => item.slot === "scope_boundaries")).toBeUndefined();
  });

  it("confirms integrations, platforms, and content ownership phrases", () => {
    const items = verified("Add an online order form, support both, and we will provide the copy");
    expect(items.find((item) => item.slot === "forms_integrations")).toMatchObject({ label: "confirmed", quote: "online order form" });
    expect(items.find((item) => item.slot === "platforms")).toMatchObject({ label: "confirmed", quote: "both" });
    expect(items.find((item) => item.slot === "content_owner")).toMatchObject({ label: "confirmed", quote: "we will provide" });
    expect(items.every((item) => item.quoteMatch?.kind === "exact")).toBe(true);
  });
});
