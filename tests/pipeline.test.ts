import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../lib/pipeline";

/** Limited mode (no API key) with slots on is what the deployed keyless site runs. */
describe("pipeline limited mode", () => {
  it("lists each vague term once even with slot rules on", async () => {
    const { analysis, mode } = await analyzeRequest("Build a modern website quickly", "all");
    expect(mode).toBe("limited");

    const ids = analysis.items.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);

    const unclearQuotes = analysis.items.filter((item) => item.label === "unclear").map((item) => item.quote);
    expect(unclearQuotes.filter((quote) => quote === "modern")).toHaveLength(1);
    expect(unclearQuotes.filter((quote) => quote === "quickly")).toHaveLength(1);
  });

  it("gives every unclear item a reason to show the reader", async () => {
    const { analysis } = await analyzeRequest("Build a modern website quickly", "all");
    for (const item of analysis.items.filter((entry) => entry.label === "unclear")) {
      expect(item.whyUnclear, `unclear item ${item.id} has no reason`).toBeTruthy();
    }
  });
});
