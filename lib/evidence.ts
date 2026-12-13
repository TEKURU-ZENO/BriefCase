// Pure helpers for the evidence page. The page reads the committed eval JSON
// and uses these to aggregate rates and to isolate the real (non-synthetic) cases,
// so before/after is always compared like for like.

export type CaseResult = {
  id: string;
  missingGold: number;
  missingFound: number;
  predictedMissing: number;
  falseMissing: number;
};

export type Rates = { falseMissingRate: number; missingRecall: number; cases: number };

const sum = (results: CaseResult[], key: keyof CaseResult) =>
  results.reduce((total, row) => total + (Number(row[key]) || 0), 0);

/** Aggregate rates with the same formulas as eval/run.ts. */
export function aggregate(results: CaseResult[]): Rates {
  const predictedMissing = sum(results, "predictedMissing");
  const missingGold = sum(results, "missingGold");
  return {
    falseMissingRate: predictedMissing ? sum(results, "falseMissing") / predictedMissing : 0,
    missingRecall: missingGold ? sum(results, "missingFound") / missingGold : 0,
    cases: results.length,
  };
}

/** Cases drawn from real public requests (synthetic ids are prefixed "syn-"). */
export function realOnly(results: CaseResult[]): CaseResult[] {
  return results.filter((row) => !row.id.startsWith("syn-"));
}

export const pct = (value: number) => `${(value * 100).toFixed(2)}%`;
