import { describe, expect, it } from "vitest";
import { proposeReplyChangesFromRules } from "../lib/replyRules";
import type { Item } from "../lib/schema";

function open(slot: string, label: "unclear" | "missing" = "missing"): Item {
  return { id: `${slot}-1`, slot, label, text: "To be confirmed" };
}

describe("keyless reply loop", () => {
  it("confirms a structured budget and deadline from the reply, quoting the reply verbatim", () => {
    const changes = proposeReplyChangesFromRules(
      "Our budget is $4,000, and we need the site to launch by March 15.",
      [open("budget"), open("deadline")],
    );
    const budget = changes.find((change) => change.slot === "budget");
    const deadline = changes.find((change) => change.slot === "deadline");
    expect(budget).toMatchObject({ newLabel: "confirmed", quote: "$4,000" });
    expect(deadline).toMatchObject({ newLabel: "confirmed", quote: "March 15" });
  });

  it("resolves free-text slots from the clause that mentions them", () => {
    const changes = proposeReplyChangesFromRules(
      "Our marketing lead Maya will approve each round. We would like two rounds of revisions before sign-off.",
      [open("approval_signoff"), open("revisions")],
    );
    expect(changes.find((c) => c.slot === "approval_signoff")?.quote).toContain("marketing lead Maya");
    expect(changes.find((c) => c.slot === "revisions")?.quote).toContain("two rounds of revisions");
  });

  it("keeps clauses whole across a bare 'and' but splits on a comma-joined 'and'", () => {
    const hosting = proposeReplyChangesFromRules(
      "We already own the domain and our developer manages hosting.",
      [open("hosting_domain")],
    );
    expect(hosting[0]?.quote).toContain("developer manages hosting");

    const content = proposeReplyChangesFromRules(
      "We have a $6,000 budget, and our team will provide the page copy.",
      [open("content_owner")],
    );
    expect(content[0]?.quote).toBe("our team will provide the page copy");
  });

  it("handles Hinglish word pages and 'hum denge' content ownership", () => {
    const changes = proposeReplyChangesFromRules(
      "Menu aur location ki copy aur photos hum denge. Website one page hogi, aur enquiries WhatsApp form se aani chahiye.",
      [open("content_owner"), open("page_count"), open("forms_integrations")],
    );
    expect(changes.find((c) => c.slot === "content_owner")?.quote).toContain("copy aur photos hum denge");
    expect(changes.find((c) => c.slot === "page_count")?.quote).toBe("one page");
    expect(changes.find((c) => c.slot === "forms_integrations")?.quote).toContain("WhatsApp form");
  });

  it("only proposes changes for still-open slots and never invents a quote", () => {
    const changes = proposeReplyChangesFromRules(
      "Members will sign in with Apple or Google. Routes must be available offline during a run.",
      [open("login"), open("offline"), { id: "budget-x", slot: "budget", label: "confirmed", text: "$10,000", quote: "$10,000" }],
    );
    expect(changes.every((change) => change.slot !== "budget")).toBe(true);
    expect(changes.every((change) => change.quote.length > 0)).toBe(true);
    expect(changes.find((c) => c.slot === "login")?.quote).toContain("sign in with Apple or Google");
    expect(changes.find((c) => c.slot === "offline")?.quote).toContain("available offline");
  });

  it("returns nothing when the reply does not address the open slots", () => {
    const changes = proposeReplyChangesFromRules("Thanks, looks good!", [open("budget"), open("deadline")]);
    expect(changes).toEqual([]);
  });
});
