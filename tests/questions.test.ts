import { describe, expect, it } from "vitest";
import { buildQuestions } from "../lib/questions";
import type { Analysis, Item } from "../lib/schema";

function missing(id: string, slot: string, question?: string): Item {
  return { id, slot, label: "missing", text: "To be confirmed", question };
}

function analysis(items: Item[]): Analysis {
  return { projectType: "website", items };
}

describe("buildQuestions", () => {
  it("sorts questions by project slot priority", () => {
    const result = buildQuestions(analysis([
      missing("r", "revisions"), missing("d", "deadline"), missing("b", "budget"),
    ]));
    expect(result[0]).toBe("What budget range should we work within?");
    expect(result[1]).toBe("What date should we plan around?");
  });

  it("builds from unclear and missing items only", () => {
    const result = buildQuestions(analysis([
      { id: "c", slot: "budget", label: "confirmed", text: "$5k", quote: "$5k" },
      { id: "u", slot: "deadline", label: "unclear", text: "Soon", quote: "soon" },
    ]));
    expect(result).toEqual(["What date should we plan around?"]);
  });

  it("merges duplicate questions", () => {
    const result = buildQuestions(analysis([
      missing("one", "deadline", "Who will approve this?"),
      missing("two", "budget", "Who will approve this"),
    ]));
    expect(result).toEqual(["Who will approve this"]);
  });

  it("can render a formal tone", () => {
    expect(buildQuestions(analysis([missing("b", "budget")]), "formal")[0]).toBe("Could you please let us know what budget range should we work within?");
  });

  it("keeps all questions available for the UI Show all control", () => {
    const questions = buildQuestions(analysis(Array.from({ length: 8 }, (_, index) => missing("i-" + index, "deadline", "Question " + (index + 1) + "?"))));
    expect(questions).toHaveLength(8);
  });
});
