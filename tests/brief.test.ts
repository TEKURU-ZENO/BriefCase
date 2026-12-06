import { describe, expect, it } from "vitest";
import { buildBrief, buildChecklist } from "../lib/brief";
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
});
