import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { analyzeRequest } from "../lib/pipeline";
import { proposeReplyChanges } from "../lib/replyPipeline";
import { checkScope } from "../lib/scopeCheck";
import type { FlagSelection } from "../lib/flags";
import type { Item } from "../lib/schema";

const caseSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(6000),
  gold: z.object({
    confirmedSlots: z.array(z.string()),
    missingSlots: z.array(z.string()),
    vagueTerms: z.array(z.string()),
  }).strict(),
}).strict();
const replyCaseSchema = z.object({
  text: z.string().min(1).max(6000),
  reply: z.string().min(1).max(6000),
  goldResolved: z.record(z.string()),
}).strict();
const scopeCaseSchema = z.object({
  id: z.string().min(1),
  brief: z.array(z.object({ slot: z.string().min(1), value: z.string().min(1) }).strict()),
  message: z.string().min(1).max(6000),
  goldChanges: z.array(z.object({ kind: z.string().min(1), slot: z.string().min(1) }).strict()),
}).strict();

type EvalCase = z.infer<typeof caseSchema>;
type ReplyEvalCase = z.infer<typeof replyCaseSchema>;
type ScopeEvalCase = z.infer<typeof scopeCaseSchema>;
type CaseMetrics = {
  id: string;
  confirmed: number;
  ungrounded: number;
  missingGold: number;
  missingFound: number;
  predictedMissing: number;
  falseMissing: number;
  vagueGold: number;
  vagueFlagged: number;
  mode: "ai" | "limited";
};
type ReplyMetrics = { id: string; goldSlots: number; resolved: number; resolvedRate: number; mode: "ai" | "limited" };

function option(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.slice(2).find((argument) => argument.startsWith(prefix))?.slice(prefix.length);
}

function normalized(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

function includesAny(text: string, terms: string[]): number {
  const haystack = normalized(text);
  return terms.filter((term) => normalized(term) && haystack.includes(normalized(term))).length;
}

function countMetrics(testCase: EvalCase, items: Item[], mode: CaseMetrics["mode"]): CaseMetrics {
  const confirmed = items.filter((item) => item.label === "confirmed");
  const missing = items.filter((item) => item.label === "missing");
  const unclear = items.filter((item) => item.label === "unclear");
  const missingSlots = new Set(missing.map((item) => normalized(item.slot)));
  const goldConfirmed = new Set(testCase.gold.confirmedSlots.map(normalized));
  const missingFound = testCase.gold.missingSlots.filter((slot) => missingSlots.has(normalized(slot))).length;
  const falseMissing = missing.filter((item) => goldConfirmed.has(normalized(item.slot))).length;
  const vagueFlagged = testCase.gold.vagueTerms.filter((term) =>
    unclear.some((item) => includesAny(item.quote ?? item.text, [term]) > 0),
  ).length;

  return {
    id: testCase.id,
    confirmed: confirmed.length,
    ungrounded: confirmed.filter((item) => !item.quote || !testCase.text.includes(item.quote)).length,
    missingGold: testCase.gold.missingSlots.length,
    missingFound,
    predictedMissing: missing.length,
    falseMissing,
    vagueGold: testCase.gold.vagueTerms.length,
    vagueFlagged,
    mode,
  };
}

function ratio(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

function printTable(rows: CaseMetrics[], rates: Record<string, number>) {
  const widths = [22, 12, 14, 14, 14, 12];
  const line = `+${widths.map((width) => "-".repeat(width + 2)).join("+")}+`;
  const render = (cells: string[]) => `| ${cells.map((cell, index) => cell.padEnd(widths[index])).join(" | ")} |`;
  console.log(line);
  console.log(render(["Request", "Mode", "Ungrounded", "Missing recall", "False missing", "Vague recall"]));
  console.log(line);
  for (const row of rows) {
    console.log(render([
      row.id.slice(0, widths[0]), row.mode,
      formatPercent(ratio(row.ungrounded, row.confirmed)),
      formatPercent(ratio(row.missingFound, row.missingGold)),
      formatPercent(ratio(row.falseMissing, row.predictedMissing)),
      row.vagueGold === 0 ? "N/A" : formatPercent(ratio(row.vagueFlagged, row.vagueGold)),
    ]));
  }
  console.log(line);
  console.log(render(["OVERALL", "", formatPercent(rates.ungroundedRate), formatPercent(rates.missingRecall), formatPercent(rates.falseMissingRate), formatPercent(rates.vagueRecall)]));
  console.log(line);
}

function goldValueMatches(goldValue: string, newText: string, quote: string): boolean {
  const normalizeValue = (value: string) => value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  const expected = normalizeValue(goldValue);
  const predicted = normalizeValue(newText) + " " + normalizeValue(quote);
  return expected.length > 0 && predicted.includes(expected);
}

async function evaluateReplies(flags: FlagSelection): Promise<{ results: ReplyMetrics[]; resolved: number; goldSlots: number; resolvedRate: number }> {
  const replyDir = path.join(process.cwd(), "eval", "data", "replies");
  const files = (await readdir(replyDir)).filter((file) => file.toLowerCase().endsWith(".json")).sort();
  const results: ReplyMetrics[] = [];
  for (const file of files) {
    const raw: unknown = JSON.parse(await readFile(path.join(replyDir, file), "utf8"));
    const parsed = replyCaseSchema.safeParse(raw);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => issue.path.join(".") + ": " + issue.message).join("; ");
      throw new Error(file + ": " + issues);
    }
    const testCase: ReplyEvalCase = parsed.data;
    const initial = flags === "all" ? await analyzeRequest(testCase.text, flags) : undefined;
    const proposed = initial
      ? await proposeReplyChanges(testCase.text, initial.analysis.items, testCase.reply, flags)
      : { proposedChanges: [], mode: "limited" as const };
    const gold = Object.entries(testCase.goldResolved);
    const resolved = gold.filter(([slot, value]) => proposed.proposedChanges.some((change) =>
      change.newLabel === "confirmed" && normalized(change.slot) === normalized(slot) && goldValueMatches(value, change.newText, change.quote),
    )).length;
    results.push({
      id: path.basename(file, ".json"),
      goldSlots: gold.length,
      resolved,
      resolvedRate: ratio(resolved, gold.length),
      mode: proposed.mode,
    });
  }
  const resolved = results.reduce((sum, item) => sum + item.resolved, 0);
  const goldSlots = results.reduce((sum, item) => sum + item.goldSlots, 0);
  const resolvedRate = ratio(resolved, goldSlots);
  console.log("\nReply loop resolution");
  console.table(results.map((item) => ({
    case: item.id,
    mode: item.mode,
    resolved: item.resolved + "/" + item.goldSlots,
    resolvedRate: formatPercent(item.resolvedRate),
  })));
  console.log("Overall resolvedRate: " + formatPercent(resolvedRate) + " (" + resolved + "/" + goldSlots + ")");
  return { results, resolved, goldSlots, resolvedRate };
}

async function evaluateScope(): Promise<{ cases: number; precision: number; recall: number; truePositives: number; predicted: number; gold: number }> {
  const scopeDir = path.join(process.cwd(), "eval", "data", "scope");
  const files = (await readdir(scopeDir)).filter((file) => file.toLowerCase().endsWith(".json")).sort();
  let truePositives = 0;
  let predicted = 0;
  let gold = 0;
  const rows: Array<{ case: string; changes: string; flags: number; goldFlags: number; correct: number }> = [];
  for (const file of files) {
    const raw: unknown = JSON.parse(await readFile(path.join(scopeDir, file), "utf8"));
    const parsed = scopeCaseSchema.safeParse(raw);
    if (!parsed.success) throw new Error(file + ": " + parsed.error.issues.map((issue) => issue.path.join(".") + ": " + issue.message).join("; "));
    const testCase: ScopeEvalCase = parsed.data;
    const flags = checkScope(testCase.brief, testCase.message);
    const predictedKeys = new Set(flags.map((flag) => `${flag.kind}:${normalized(flag.slot)}`));
    const goldKeys = new Set(testCase.goldChanges.map((change) => `${change.kind}:${normalized(change.slot)}`));
    const correct = [...predictedKeys].filter((key) => goldKeys.has(key)).length;
    truePositives += correct;
    predicted += predictedKeys.size;
    gold += goldKeys.size;
    rows.push({ case: testCase.id, changes: testCase.goldChanges.length ? "yes" : "none", flags: predictedKeys.size, goldFlags: goldKeys.size, correct });
  }
  const precision = ratio(truePositives, predicted);
  const recall = ratio(truePositives, gold);
  console.log("\nScope-change detection");
  console.table(rows);
  console.log(`Precision: ${formatPercent(precision)} (${truePositives}/${predicted}) · Recall: ${formatPercent(recall)} (${truePositives}/${gold})`);
  return { cases: files.length, precision, recall, truePositives, predicted, gold };
}

async function main() {
  const flagsValue = option("flags");
  const split = option("split");
  if (flagsValue !== "all" && flagsValue !== "none") throw new Error("Use --flags=none or --flags=all.");
  if (split !== "dev" && split !== "holdout") throw new Error("Use --split=dev or --split=holdout.");
  const flags: FlagSelection = flagsValue;
  const dataDir = path.join(process.cwd(), "eval", "data", split);
  const files = (await readdir(dataDir)).filter((file) => file.toLowerCase().endsWith(".json")).sort();
  if (!files.length) throw new Error(`No JSON eval cases found in ${path.relative(process.cwd(), dataDir)}.`);

  const cases: EvalCase[] = [];
  for (const file of files) {
    const raw: unknown = JSON.parse(await readFile(path.join(dataDir, file), "utf8"));
    const parsed = caseSchema.safeParse(raw);
    if (!parsed.success) throw new Error(`${file}: ${parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")}`);
    cases.push(parsed.data);
  }

  const ids = new Set<string>();
  for (const testCase of cases) {
    if (ids.has(testCase.id)) throw new Error(`Duplicate eval id: ${testCase.id}`);
    ids.add(testCase.id);
  }

  const rows: CaseMetrics[] = [];
  for (const testCase of cases) {
    const result = await analyzeRequest(testCase.text, flags);
    rows.push(countMetrics(testCase, result.analysis.items, result.mode));
  }

  const totals = rows.reduce((sum, row) => ({
    confirmed: sum.confirmed + row.confirmed,
    ungrounded: sum.ungrounded + row.ungrounded,
    missingGold: sum.missingGold + row.missingGold,
    missingFound: sum.missingFound + row.missingFound,
    predictedMissing: sum.predictedMissing + row.predictedMissing,
    falseMissing: sum.falseMissing + row.falseMissing,
    vagueGold: sum.vagueGold + row.vagueGold,
    vagueFlagged: sum.vagueFlagged + row.vagueFlagged,
  }), { confirmed: 0, ungrounded: 0, missingGold: 0, missingFound: 0, predictedMissing: 0, falseMissing: 0, vagueGold: 0, vagueFlagged: 0 });
  const rates = {
    ungroundedRate: ratio(totals.ungrounded, totals.confirmed),
    missingRecall: ratio(totals.missingFound, totals.missingGold),
    falseMissingRate: ratio(totals.falseMissing, totals.predictedMissing),
    vagueRecall: ratio(totals.vagueFlagged, totals.vagueGold),
  };

  printTable(rows, rates);
  const replyEvaluation = await evaluateReplies(flags);
  const scopeEvaluation = await evaluateScope();
  const date = new Date().toISOString().slice(0, 10);
  const resultDir = path.join(process.cwd(), "eval", "results");
  await mkdir(resultDir, { recursive: true });
  const outputPath = path.join(resultDir, `${date}-${flags}-${split}.json`);
  await writeFile(outputPath, JSON.stringify({ date, flags, split, cases: rows.length, totals, rates: { ...rates, resolvedRate: replyEvaluation.resolvedRate }, results: rows, replyEvaluation, scopeEvaluation }, null, 2) + "\n", "utf8");
  console.log(`Saved ${path.relative(process.cwd(), outputPath)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
