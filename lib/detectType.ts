import lexicon from "./rules/lexicon.json";
import type { Analysis } from "./schema";

type ProjectType = Analysis["projectType"];
type DetectedType = Exclude<ProjectType, "other">;
const typeOrder: DetectedType[] = ["landing_page", "mobile_app", "dashboard", "brand", "website"];

function containsTerm(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, "iu").test(text);
}

/** Keyword evidence wins; the model type resolves keyword ties and no-match cases. */
export function detectType(text: string, modelType?: ProjectType): ProjectType {
  const scores = typeOrder.map((type) => ({
    type,
    score: lexicon.projectTypes[type].filter((term) => containsTerm(text, term)).length,
  }));
  const bestScore = Math.max(0, ...scores.map((entry) => entry.score));
  if (bestScore === 0) return modelType ?? "other";
  const leaders = scores.filter((entry) => entry.score === bestScore).map((entry) => entry.type);
  if (modelType && leaders.includes(modelType as DetectedType)) return modelType;
  return leaders[0];
}
