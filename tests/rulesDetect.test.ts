import { describe, expect, it } from "vitest";
import { addNotCheckedSlots, detectRuleItems } from "../lib/rulesDetect";
import { completeSlotItems } from "../lib/merge";
import { slotsFor } from "../lib/slotRules";
import { verifyItems } from "../lib/verify";

describe("limited-mode slot detectors", () => {
  it("detects and verifies a budget mention without confirming its value", () => {
    const request = "Budget is around 40k";
    const [budget] = verifyItems(request, detectRuleItems(request));
    expect(budget).toMatchObject({
      slot: "budget",
      label: "unclear",
      quote: "40k",
      quoteMatch: { start: 17, end: 20, kind: "exact" },
    });
    // Every rule-detected item carries a plain reason and a question, never a bare flag.
    expect(budget.whyUnclear).toBeTruthy();
    expect(budget.question).toBeTruthy();
    expect(budget.text).not.toBe("Detected by rules, please confirm");
  });

  it("gives every rule-detected item a reason and a question", () => {
    const request = "Budget 40k, menu page, in 3 weeks, iOS and Android, contact form";
    for (const item of verifyItems(request, detectRuleItems(request))) {
      expect(item.whyUnclear, `${item.slot} has no reason`).toBeTruthy();
      expect(item.question, `${item.slot} has no question`).toBeTruthy();
    }
  });

  it("detects a named page and order form as separate unclear slots", () => {
    const request = "menu page and an online order form";
    const verified = verifyItems(request, detectRuleItems(request));
    expect(verified.map((item) => item.slot)).toEqual(["page_count", "forms_integrations"]);
    expect(verified.map((item) => item.quote)).toEqual(["menu page", "online order form"]);
    expect(verified.every((item) => item.label === "unclear" && item.quoteMatch?.kind === "exact")).toBe(true);
  });

  it("detects deadline phrases and numeric page counts", () => {
    const request = "Ship in 3 weeks for a 5-page website";
    const verified = verifyItems(request, detectRuleItems(request));
    expect(verified.map((item) => item.slot)).toEqual(["deadline", "page_count"]);
    expect(verified.map((item) => item.quote)).toEqual(["in 3 weeks", "5-page"]);
    expect(verified.every((item) => item.quoteMatch?.kind === "exact")).toBe(true);
  });

  it("detects supported platforms", () => {
    const request = "Please support iOS, Android, and web";
    const [platform] = verifyItems(request, detectRuleItems(request));
    expect(platform).toMatchObject({ slot: "platforms", label: "unclear", quote: "iOS" });
    expect(platform.quoteMatch?.kind).toBe("exact");
  });

  it("shows unchecked slots when schema completion is off and missing slots when on", () => {
    const request = "Budget is around 40k";
    const budget = verifyItems(request, detectRuleItems(request));
    const baseline = addNotCheckedSlots(budget, "website");
    expect(baseline.find((item) => item.slot === "deadline")?.label).toBe("not_checked");
    expect(baseline.find((item) => item.slot === "budget")?.label).toBe("unclear");
    expect(baseline.some((item) => item.label === "missing")).toBe(false);

    const withSchemaSlots = completeSlotItems(budget, "website", slotsFor("website"));
    expect(withSchemaSlots.find((item) => item.slot === "deadline")?.label).toBe("missing");
  });
});
