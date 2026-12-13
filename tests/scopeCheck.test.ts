import { describe, expect, it } from "vitest";
import { checkScope, briefFromItems, type BriefLine } from "../lib/scopeCheck";
import type { Item } from "../lib/schema";

const brief: BriefLine[] = [
  { slot: "deliverables", value: "five-page website" },
  { slot: "deadline", value: "launch on June 15" },
  { slot: "budget", value: "$7,500 budget" },
  { slot: "forms_integrations", value: "online catering enquiry forms and Instagram links" },
];

describe("scope-change check", () => {
  it("flags a new deliverable not in the agreed brief", () => {
    const flags = checkScope(brief, "Can you also build a mobile app for members?");
    expect(flags.some((flag) => flag.kind === "new_deliverable" && flag.slot === "deliverables")).toBe(true);
    expect(flags.find((flag) => flag.kind === "new_deliverable")?.quote).toContain("mobile app");
  });

  it("flags a new integration while ignoring one already agreed", () => {
    const flags = checkScope(brief, "Please also connect the forms to HubSpot and keep the Instagram links.");
    expect(flags.filter((flag) => flag.kind === "new_integration")).toHaveLength(1);
    expect(flags.find((flag) => flag.kind === "new_integration")?.quote).toContain("HubSpot");
  });

  it("flags a changed deadline and quotes the new date", () => {
    const flags = checkScope(brief, "We now need to go live by August 1 instead.");
    const changed = flags.find((flag) => flag.kind === "changed_deadline");
    expect(changed).toBeTruthy();
    expect(changed?.briefValue).toBe("launch on June 15");
    expect(changed?.quote).toContain("August 1");
  });

  it("flags a changed budget", () => {
    const flags = checkScope(brief, "Our budget has dropped to $5,000.");
    expect(flags.find((flag) => flag.kind === "changed_budget")?.quote).toContain("$5,000");
  });

  it("raises nothing when the message only restates agreed scope", () => {
    const flags = checkScope(brief, "Confirming the five-page website, the $7,500 budget, and the June 15 launch.");
    expect(flags).toEqual([]);
  });

  it("builds brief lines from confirmed items only", () => {
    const items: Item[] = [
      { id: "a", slot: "deliverables", label: "confirmed", text: "website", quote: "website" },
      { id: "b", slot: "budget", label: "missing", text: "To be confirmed" },
    ];
    expect(briefFromItems(items)).toEqual([{ slot: "deliverables", value: "website" }]);
  });
});
