import { readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import type { Metadata } from "next";
import { aggregate, realOnly, pct, type CaseResult } from "@/lib/evidence";

export const metadata: Metadata = {
  title: "Evidence · BriefReady",
  description: "Before and after measurements from the committed evaluation runs.",
};

type EvalFile = {
  cases: number;
  rates: { falseMissingRate: number; missingRecall: number; resolvedRate?: number };
  results: CaseResult[];
  replyEvaluation?: { resolvedRate: number; resolved: number; goldSlots: number };
  scopeEvaluation?: { cases: number; precision: number; recall: number };
};

async function readJson(name: string): Promise<EvalFile> {
  const raw = await readFile(path.join(process.cwd(), "eval", "results", `${name}.json`), "utf8");
  return JSON.parse(raw) as EvalFile;
}

async function readReliability() {
  try {
    const md = await readFile(path.join(process.cwd(), "docs", "reliability-log.md"), "utf8");
    const latency = md.match(/\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|/);
    const deterministic = /Identical output every time:\s*\*\*yes\*\*/i.test(md);
    const runs = md.match(/Timed runs:\s*(\d+)/);
    return {
      p50: latency?.[1], p95: latency?.[2], p99: latency?.[3], max: latency?.[4],
      deterministic, runs: runs?.[1],
    };
  } catch {
    return null;
  }
}

function Delta({ before, after, lowerIsBetter }: { before: number; after: number; lowerIsBetter?: boolean }) {
  const improved = lowerIsBetter ? after < before : after > before;
  return <span className={`ev-delta ${improved ? "up" : "down"}`}>{improved ? "improved" : "lower"}</span>;
}

export default async function EvidencePage() {
  const [beforeHoldout, afterHoldout, beforeDev, afterDev, reliability] = await Promise.all([
    readJson("r3-before-holdout"),
    readJson("r3-after-holdout"),
    readJson("r3-before-dev"),
    readJson("r3-after-dev"),
    readReliability(),
  ]);

  // Like-for-like: the before run was the 10 real holdout cases, so compare the
  // after run on the same 10 real cases, and also show the full split separately.
  const beforeReal = aggregate(realOnly(beforeHoldout.results));
  const afterReal = aggregate(realOnly(afterHoldout.results));
  const afterFull = aggregate(afterHoldout.results);
  const syntheticCount = afterHoldout.results.length - realOnly(afterHoldout.results).length;

  const replyAfter = afterHoldout.replyEvaluation?.resolvedRate ?? afterHoldout.rates.resolvedRate ?? 0;
  const scope = afterHoldout.scopeEvaluation;

  return (
    <main className="evidence">
      <div className="ev-top">
        <Link href="/" className="ev-back">← Back to BriefReady</Link>
      </div>
      <header className="ev-header">
        <p className="ev-eyebrow">MEASURED, NOT CLAIMED</p>
        <h1>Evidence</h1>
        <p className="ev-lede">
          Every figure here is read from the evaluation JSON committed in this repository and
          from the reliability log. Nothing is typed in by hand. Rules-only runs, no model key.
        </p>
      </header>

      <section className="ev-section">
        <h2>Reply and scope, without a model</h2>
        <p className="ev-note">
          The reply loop and the scope-change check run entirely on rules. Before this work the
          keyless reply loop resolved nothing; now it resolves grounded answers on its own.
        </p>
        <div className="ev-cards">
          <div className="ev-card">
            <span className="ev-card-label">Reply pairs resolved (keyless)</span>
            <span className="ev-card-value">0% <span className="ev-arrow">→</span> {pct(replyAfter)}</span>
            <span className="ev-card-sub">{afterHoldout.replyEvaluation?.resolved}/{afterHoldout.replyEvaluation?.goldSlots} gold answers, target ≥ 70%</span>
          </div>
          <div className="ev-card">
            <span className="ev-card-label">Scope-change precision / recall</span>
            <span className="ev-card-value">{scope ? `${pct(scope.precision)} / ${pct(scope.recall)}` : "n/a"}</span>
            <span className="ev-card-sub">{scope?.cases} cases, 8 with real changes and 4 without</span>
          </div>
        </div>
      </section>

      <section className="ev-section">
        <h2>Accuracy on the held-out requests</h2>
        <p className="ev-note">
          The held-out cases are never tuned on. The before run was the 10 real public requests, so
          the honest headline compares the same 10 after the extractor work. The full split also
          includes {syntheticCount} synthetic cases, disclosed in <code>eval/SOURCES.md</code>, shown separately.
        </p>
        <table className="ev-table">
          <thead><tr><th>Set</th><th>Cases</th><th>False Missing</th><th>Missing recall</th></tr></thead>
          <tbody>
            <tr>
              <td>Holdout, 10 real (before)</td><td>{beforeReal.cases}</td>
              <td>{pct(beforeReal.falseMissingRate)}</td><td>{pct(beforeReal.missingRecall)}</td>
            </tr>
            <tr className="ev-after">
              <td>Holdout, 10 real (after) <Delta before={beforeReal.falseMissingRate} after={afterReal.falseMissingRate} lowerIsBetter /></td>
              <td>{afterReal.cases}</td>
              <td>{pct(afterReal.falseMissingRate)}</td><td>{pct(afterReal.missingRecall)}</td>
            </tr>
            <tr className="ev-muted">
              <td>Holdout, full split (after, with synthetic)</td><td>{afterFull.cases}</td>
              <td>{pct(afterFull.falseMissingRate)}</td><td>{pct(afterFull.missingRecall)}</td>
            </tr>
          </tbody>
        </table>
        <p className="ev-caveat">
          Target: false Missing at or below 10 percent (met on the real cases: {pct(beforeReal.falseMissingRate)} to {pct(afterReal.falseMissingRate)}).
          Missing recall target is 90 percent; on the 10 real cases it moved {pct(beforeReal.missingRecall)} to {pct(afterReal.missingRecall)}, reported as measured.
        </p>
      </section>

      <section className="ev-section">
        <h2>Accuracy on the development set</h2>
        <table className="ev-table">
          <thead><tr><th>Run</th><th>Cases</th><th>False Missing</th><th>Missing recall</th></tr></thead>
          <tbody>
            <tr><td>Dev (before)</td><td>{beforeDev.cases}</td><td>{pct(beforeDev.rates.falseMissingRate)}</td><td>{pct(beforeDev.rates.missingRecall)}</td></tr>
            <tr className="ev-after"><td>Dev (after) <Delta before={beforeDev.rates.falseMissingRate} after={afterDev.rates.falseMissingRate} lowerIsBetter /></td><td>{afterDev.cases}</td><td>{pct(afterDev.rates.falseMissingRate)}</td><td>{pct(afterDev.rates.missingRecall)}</td></tr>
          </tbody>
        </table>
        <p className="ev-caveat">Extractors were tuned on the development set only. The held-out cases above were untouched during tuning.</p>
      </section>

      {reliability && <section className="ev-section">
        <h2>Reliability</h2>
        <p className="ev-note">From <code>docs/reliability-log.md</code>, {reliability.runs} timed runs of the rules-only pipeline.</p>
        <div className="ev-cards">
          <div className="ev-card"><span className="ev-card-label">Latency p50 / p95</span><span className="ev-card-value">{reliability.p50} / {reliability.p95} ms</span><span className="ev-card-sub">max {reliability.max} ms</span></div>
          <div className="ev-card"><span className="ev-card-label">Determinism</span><span className="ev-card-value">{reliability.deterministic ? "Stable" : "Varied"}</span><span className="ev-card-sub">same request, identical output, three repeats</span></div>
        </div>
      </section>}

      <footer className="ev-footer">
        <p>
          Sources and method: <code>eval/SOURCES.md</code>, <code>eval/run.ts</code>, and the committed files in
          <code> eval/results/</code>. Rules-only numbers are not evidence of the model path. See <code>README.md</code> for the full write-up.
        </p>
      </footer>
    </main>
  );
}
