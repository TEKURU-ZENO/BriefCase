import { describe, expect, it } from "vitest";
import { aggregate, realOnly, pct } from "../lib/evidence";
import type { CaseResult } from "../lib/evidence";

const rows: CaseResult[] = [
  { id: "public-a", missingGold: 8, missingFound: 5, predictedMissing: 10, falseMissing: 1 },
  { id: "public-b", missingGold: 4, missingFound: 4, predictedMissing: 5, falseMissing: 0 },
  { id: "syn-c", missingGold: 10, missingFound: 9, predictedMissing: 12, falseMissing: 2 },
];

describe("evidence math", () => {
  it("aggregates with the eval formulas", () => {
    const all = aggregate(rows);
    expect(all.cases).toBe(3);
    expect(all.falseMissingRate).toBeCloseTo(3 / 27, 6); // falseMissing / predictedMissing
    expect(all.missingRecall).toBeCloseTo(18 / 22, 6); // missingFound / missingGold
  });

  it("isolates the real (non-synthetic) cases for a like-for-like comparison", () => {
    const real = realOnly(rows);
    expect(real.map((r) => r.id)).toEqual(["public-a", "public-b"]);
    const r = aggregate(real);
    expect(r.cases).toBe(2);
    expect(r.falseMissingRate).toBeCloseTo(1 / 15, 6);
    expect(r.missingRecall).toBeCloseTo(9 / 12, 6);
  });

  it("guards against divide-by-zero", () => {
    expect(aggregate([])).toEqual({ falseMissingRate: 0, missingRecall: 0, cases: 0 });
  });

  it("formats percentages", () => {
    expect(pct(0.139)).toBe("13.90%");
  });
});
