import { describe, expect, it } from "vitest";
import { buildBrief, buildChecklist, buildClientMessage } from "../lib/brief";
import type { Analysis } from "../lib/schema";

const sample: Analysis = {
  projectType: "website",
  items: [
    { id: "a", slot: "goal_audience", label: "confirmed", text: "Reach local families", quote: "local families" },
    { id: "b", slot: "deadline", label: "unclear", text: "Soon", quote: "soon" },
    { id: "c", slot: "budget", label: "missing", text: "An invented budget" },
  ],
};

describe("brief and checklist", () => {
  it("shows confirmed text and placeholders for unclear or missing slots", () => {
    const brief = buildBrief(sample);
    expect(brief).toContain("Goal and audience: Reach local families");
    expect(brief).toContain("Deadline: To be confirmed");
    expect(brief).toContain("Budget: To be confirmed");
    expect(brief).not.toContain("An invented budget");
  });

  it("prints Markdown when requested", () => {
    expect(buildBrief(sample, "markdown")).toContain("- **Goal and audience:** Reach local families");
    expect(buildChecklist(sample, "markdown")).toContain("- [x] **Goal and audience:** Reach local families");
  });

  it("builds a checklist from configured slots and checks only confirmed values", () => {
    const checklist = buildChecklist(sample);
    expect(checklist).toContain("[x] Goal and audience: Reach local families");
    expect(checklist).toContain("[ ] Deadline: To be confirmed");
    expect(checklist).toContain("[ ] Budget: To be confirmed");
  });

  it("retains the baseline brief when schema slots are disabled", () => {
    expect(buildBrief(sample, "plain", false)).toContain("Unclear");
    expect(buildBrief(sample, "plain", false)).not.toContain("Page count:");
  });

  it("builds a client message with captured details, open questions and no invented values", () => {
    const message = buildClientMessage(sample, ["What is your budget range?", "When do you need to launch?"]);
    expect(message).toContain("Goal and audience: Reach local families");
    expect(message).toContain("1. What is your budget range?");
    expect(message).toContain("2. When do you need to launch?");
    expect(message).not.toContain("An invented budget");
    expect(message).not.toMatch(/—/); // no em dashes in client-facing copy
  });

  it("asks questions first when nothing is confirmed yet", () => {
    const empty: Analysis = { projectType: "website", items: [{ id: "x", slot: "budget", label: "missing", text: "To be confirmed" }] };
    const message = buildClientMessage(empty, ["What is your budget?"]);
    expect(message).toContain("still gathering the specifics");
    expect(message).toContain("1. What is your budget?");
  });
});
