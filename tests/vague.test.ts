import { describe, expect, it } from "vitest";
import { findVagueTerms, isVague } from "../lib/vague";

describe("findVagueTerms", () => {
  it("returns case-insensitive source offsets for vague terms", () => {
    expect(findVagueTerms("Make it MODERN and user-friendly.").map(({ term, start, end }) => ({ term, start, end }))).toEqual([
      { term: "MODERN", start: 8, end: 14 },
      { term: "user-friendly", start: 19, end: 32 },
    ]);
  });

  it("uses word boundaries", () => {
    expect(findVagueTerms("The modernist would cleanly modernize it.").map((item) => item.term)).toEqual([]);
  });

  it("maps vague categories to a slot and clarifying question", () => {
    const [term] = findVagueTerms("We need it ASAP.");
    expect(term).toMatchObject({ term: "ASAP", group: "time", slot: "deadline" });
    expect(term.question).toContain("date");
  });

  it("prefers a longer phrase over an overlapping shorter term", () => {
    expect(findVagueTerms("We have a few pages.").map((item) => item.term)).toEqual(["a few"]);
  });

  it("reports whether any term was found", () => {
    expect(isVague("Please make it scalable.")).toBe(true);
    expect(isVague("The scope is five pages.")).toBe(false);
  });
});
