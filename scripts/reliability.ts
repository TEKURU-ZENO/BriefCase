/**
 * Reliability probe for the deterministic (rules-only) analyze pipeline.
 *
 * Runs the analyzer many times over a fixed corpus with no provider key, records
 * per-run latency, and checks that identical input yields byte-identical output.
 * Writes docs/reliability-log.md. Run with: npm run reliability
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { analyzeRequest } from "../lib/pipeline";

const RUNS = 100;
const DATA_DIRS = ["eval/data/holdout", "eval/data/dev"];
const LOG_PATH = "docs/reliability-log.md";

async function loadCases(): Promise<{ id: string; text: string }[]> {
  const cases: { id: string; text: string }[] = [];
  for (const dir of DATA_DIRS) {
    let files: string[] = [];
    try {
      files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
    } catch {
      continue;
    }
    for (const file of files.sort()) {
      const raw = JSON.parse(await readFile(path.join(dir, file), "utf8"));
      if (typeof raw.text === "string") {
        cases.push({ id: raw.id ?? file.replace(/\.json$/, ""), text: raw.text });
      }
    }
  }
  return cases;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.min(Math.max(rank, 0), sorted.length - 1)];
}

const round = (n: number) => Math.round(n * 100) / 100;

async function main() {
  const cases = await loadCases();
  if (cases.length === 0) throw new Error("No eval cases found to probe.");

  const usingKey = Boolean(process.env.OPENAI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY);
  if (usingKey) {
    throw new Error("Unset provider keys before probing: this measures the deterministic path.");
  }

  // Warm up the module graph so the first timed run is not an outlier.
  await analyzeRequest(cases[0].text);

  const latencies: number[] = [];
  for (let i = 0; i < RUNS; i += 1) {
    const sample = cases[i % cases.length];
    const start = performance.now();
    await analyzeRequest(sample.text);
    latencies.push(performance.now() - start);
  }

  // Determinism: each unique case analysed three times must serialise identically.
  let determinismMismatches = 0;
  for (const sample of cases) {
    const outputs: string[] = [];
    for (let r = 0; r < 3; r += 1) {
      const { analysis } = await analyzeRequest(sample.text);
      outputs.push(JSON.stringify(analysis));
    }
    if (!(outputs[0] === outputs[1] && outputs[1] === outputs[2])) {
      determinismMismatches += 1;
    }
  }

  const sorted = [...latencies].sort((a, b) => a - b);
  const stats = {
    runs: RUNS,
    cases: cases.length,
    p50: round(percentile(sorted, 50)),
    p95: round(percentile(sorted, 95)),
    p99: round(percentile(sorted, 99)),
    max: round(sorted[sorted.length - 1]),
    mean: round(latencies.reduce((a, b) => a + b, 0) / latencies.length),
  };
  const deterministic = determinismMismatches === 0;

  const date = new Date().toISOString().slice(0, 10);
  const md = `# Reliability log

Deterministic (rules-only) analyze pipeline. Regenerate with \`npm run reliability\`.

## ${date}

- Environment: Node ${process.version}, no provider key (limited mode).
- Corpus: ${stats.cases} requests from ${DATA_DIRS.join(", ")}.
- Timed runs: ${stats.runs} (cycled over the corpus).

### Latency per analysis (ms)

| p50 | p95 | p99 | max | mean |
| ---: | ---: | ---: | ---: | ---: |
| ${stats.p50} | ${stats.p95} | ${stats.p99} | ${stats.max} | ${stats.mean} |

### Determinism

- Each of the ${stats.cases} requests was analysed three times.
- Identical output every time: **${deterministic ? "yes" : "no"}** (${determinismMismatches} mismatch${determinismMismatches === 1 ? "" : "es"}).

${deterministic
    ? "The rules-only path is pure: same request in, same brief out. No run varied."
    : "A request produced differing output across runs. Investigate before relying on the figures above."}
`;

  await mkdir(path.dirname(LOG_PATH), { recursive: true });
  await writeFile(LOG_PATH, md, "utf8");

  console.log(`Reliability: p50=${stats.p50}ms p95=${stats.p95}ms max=${stats.max}ms`);
  console.log(`Determinism: ${deterministic ? "stable" : `${determinismMismatches} mismatches`}`);
  console.log(`Wrote ${LOG_PATH}`);

  if (!deterministic) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
