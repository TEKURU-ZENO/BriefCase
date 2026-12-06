import lexicon from "./rules/lexicon.json";

export type VagueGroup = keyof typeof lexicon.vague;
export type VagueTerm = {
  term: string;
  group: VagueGroup;
  start: number;
  end: number;
  slot: string;
  whyUnclear: string;
  question: string;
};

const groupDetails: Record<VagueGroup, Pick<VagueTerm, "slot" | "whyUnclear" | "question">> = {
  style: { slot: "assets_brand", whyUnclear: "This style term can mean different things without a shared reference.", question: "Do you have a reference or example that captures this style?" },
  effort: { slot: "scope_boundaries", whyUnclear: "This effort term does not define what is included in the work.", question: "Which outcomes or features are essential for the first delivery?" },
  time: { slot: "deadline", whyUnclear: "This time term does not give a specific target date.", question: "What date should we plan around?" },
  quantity: { slot: "deliverables", whyUnclear: "This quantity term does not give a specific count or range.", question: "What number or range should we plan for?" },
  quality: { slot: "definition_of_done", whyUnclear: "This quality term needs a concrete measure of success.", question: "What would a successful result look like?" },
};

function escapeRegex(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Find vague phrases with half-open offsets into the original request. */
export function findVagueTerms(text: string): VagueTerm[] {
  const matches: VagueTerm[] = [];
  for (const group of Object.keys(lexicon.vague) as VagueGroup[]) {
    const details = groupDetails[group];
    for (const term of [...lexicon.vague[group]].sort((a, b) => b.length - a.length)) {
      const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegex(term)}(?![\\p{L}\\p{N}_])`, "giu");
      for (const match of text.matchAll(pattern)) {
        const start = match.index;
        if (start === undefined) continue;
        matches.push({ term: match[0], group, start, end: start + match[0].length, ...details });
      }
    }
  }

  const byStart = matches.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const accepted: VagueTerm[] = [];
  for (const match of byStart) {
    if (accepted.some((prior) => match.start < prior.end && prior.start < match.end)) continue;
    accepted.push(match);
  }
  return accepted;
}

export function isVague(text: string): boolean {
  return findVagueTerms(text).length > 0;
}
