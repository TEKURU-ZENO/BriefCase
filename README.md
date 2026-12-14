# BriefReady

[![CI](https://github.com/TEKURU-ZENO/BriefCase/actions/workflows/ci.yml/badge.svg)](https://github.com/TEKURU-ZENO/BriefCase/actions/workflows/ci.yml)

BriefReady turns a project request into a structured first brief, checklist, and set of client questions.

## Project links

- Live app: [brief-case-silk.vercel.app](https://brief-case-silk.vercel.app/).
- Evidence page: [/evidence](https://brief-case-silk.vercel.app/evidence) reads the committed eval and reliability figures live.
- Final report: [REPORT.md](REPORT.md) (privacy, security, accessibility, responsible design, limitations, roadmap).
- Demo video: not recorded yet.

The deployment runs the rules engine with no model API key configured. The request analysis, the reply loop, and the scope-change check all run keyless with the deterministic rules engine. Adding a provider key to a self-hosted instance swaps the request analysis and reply loop onto the AI path; the quote verifier and scope check stay the same.

The initial repository history is one scaffold commit (`f434972`, “Scaffold BriefReady app”). The starting workspace was delivered as a complete implementation before Git was initialized, so that first snapshot could not be split into meaningful development commits without rewriting history. Subsequent changes are recorded in separate commits.

## Plan and implementation

The original plan was to scaffold the app, then develop quote verification, schema based missing slot checks, and a reply loop behind feature flags. The delivered app includes those three improvements, a rules only fallback, request redaction, a three pane interface, inline editing, and an evaluation runner. See [ARCHITECTURE.md](ARCHITECTURE.md) for the current flow and [CHANGELOG.md](CHANGELOG.md) for later work.

The evaluation corpus is 50 labelled cases: 25 paraphrased public requests and 25 synthetic cases added later for breadth (disclosed in [eval/SOURCES.md](eval/SOURCES.md)). The 2026-12-08 table just below predates the synthetic additions and reports the original 25-case pilot only. It is still small for strong quality claims, and no provider-backed run has been recorded. Do not treat rules-only results as evidence of the model path. A provider-backed before/after comparison is pending an available model provider key.

### Rules-engine results (no API key configured)

These 2026-12-08 runs used the original 25 labelled cases (the Round 2 pilot set, before the 25 synthetic additions). No `OPENAI_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, or `.env.local` was available, so **every request ran in limited mode**. The table records the off/on comparison for the local fallback only; it does not measure model performance. Reply resolution was 0% in these older runs because proposals then required the model provider; the Round 3 keyless reply loop below changed that.

| Split | Rules engine | Ungrounded | Missing recall | False missing | Vague recall | Reply resolved |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Dev (15) | Before (flags off) | 0.00% | 97.64% | 26.29% | 0.00% | 0.00% |
| Dev (15) | After (flags on) | 0.00% | 92.91% | 24.42% | 100.00% | 0.00% |
| Holdout (10) | Before (flags off) | 0.00% | 92.31% | 24.49% | 0.00% | 0.00% |
| Holdout (10) | After (flags on) | 0.00% | 91.21% | 22.54% | 100.00% | 0.00% |

Machine-readable runs: [dev, flags off](eval/results/2026-12-08-none-dev.json), [dev, flags on](eval/results/2026-12-08-all-dev.json), [holdout, flags off](eval/results/2026-12-08-none-holdout.json), and [holdout, flags on](eval/results/2026-12-08-all-holdout.json). Source links and paraphrase notes are in [eval/SOURCES.md](eval/SOURCES.md).

### Round 3 · Improvement 1 — keyless reply loop and scope-change check

Before this improvement the reply loop produced nothing without a provider key (0% resolved). It now runs in the rules engine: deterministic extractors read the client reply, and every proposed change quotes a verbatim span of the reply, re-verified by `lib/verify.ts` before it is shown. A new scope-change check compares a later client message against the agreed brief and flags unapproved additions and changed deadline or budget values, each quoting the new message.

| Metric | Before (`r3-before`) | After (`r3-after`) | Target |
| --- | ---: | ---: | ---: |
| Reply resolved (10 pairs, no key) | 0.00% | 95.83% (23 of 24) | ≥ 70% |
| Scope-change precision (12 cases) | n/a | 100.00% | high |
| Scope-change recall (12 cases) | n/a | 100.00% | high |

Runs: [r3-before holdout](eval/results/r3-before-holdout.json), [r3-after holdout](eval/results/r3-after-holdout.json), and the matching `-dev` files. The 10 reply pairs and 12 scope cases are a small pilot; the matchers are general keyword rules, not fixture-specific, but the set is too small for a strong quality claim. Reply proposals and scope flags stay pending until accepted in the Questions panel.

### Round 3 · Improvement 2 — accuracy on more requests

The extractors were widened to catch stated-but-missed fields (word-number and bounded deadlines such as "within seven days", "X is ready" content and asset ownership, "front end only" / "no forms" scope boundaries, "responsive" / "on mobile and desktop", bare "SEO", analytics and email integrations, and hosting). An explicit audience/goal and scope-cue extractor was added. Items are still deduplicated by slot, every unclear item carries a `whyUnclear` reason and a client question (including rule-detected items such as an unpriced "budget" or a bare "menu page"), and the eval now prints vague recall as `N/A` for requests with no gold vague terms. The corpus grew from 25 to 50 cases (see [SOURCES.md](eval/SOURCES.md) for the 25 synthetic additions).

Tuning used `dev` only. The honest held-back measure is the **original 10 real holdout cases** (not the easier synthetic ones):

| Held-back measure | Before (`r3-before`) | After (`r3-after`) | Target |
| --- | ---: | ---: | ---: |
| False Missing, 10 real holdout | 13.01% | **8.70%** | ≤ 10% |
| Missing recall, 10 real holdout | 89.01% | 87.91% | ≥ 90% |

False Missing met the target and improved on reserved cases. Missing recall dipped slightly (one broader extractor now confirms a field that one gold case left open) and is just under target; it is reported honestly rather than tuned against the held-back set. For reference, the full 20-case holdout (real + synthetic) scores 4.88% false Missing and 93.92% recall, but that number is lifted by the authored cases and is not the headline.

### Round 3 · Improvement 3 — keyboard-first accessibility

The findings list is fully keyboard navigable (arrow keys between cards, `Enter` to view a source quote, `E` to edit, `Esc` to cancel), with a `?` shortcuts dialog, a polite `aria-live` region that announces each result, and focus moved to the findings heading after analysis. Every serious and critical colour-contrast failure that axe found was fixed, so the automated scan passes with zero. The keyboard pass and a 375 px responsive check are logged in [ACCESSIBILITY.md](ACCESSIBILITY.md); a manual screen-reader pass and formal usability sessions are marked as still open.

### Round 3 · Reliability

- GitHub Actions CI runs type check, unit tests, eval on both splits, and `next build`, plus a second job that installs Chromium and runs the Playwright end-to-end and `@axe-core/playwright` checks.
- A 1,000-case property test (`tests/verify.property.test.ts`) holds the core rule that a confirmed item always carries a verified, in-bounds quote and that a non-matching quote is never confirmed.
- `npm run reliability` runs the rules-only pipeline 100 times and checks determinism; the latest log (`docs/reliability-log.md`) records p50 1.5 ms, p95 3.7 ms, and identical output over three repeats.
- A React error boundary (`app/error.tsx`) catches render errors with a recovery action.

### Round 3 · Usability

- "Copy as message" builds a friendly, ready-to-send client message from the confirmed details and open questions.
- The request and its analysis persist in device-local `localStorage`, with a Clear control; nothing is sent to a server (see [PRIVACY.md](PRIVACY.md)).
- Export the brief as Markdown, or print it to PDF with dedicated print styles.
- A plain-language status banner after analysis says what is set, what needs a client check, and what to do next.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app locally (works with or without a provider key). |
| `npm run build` | Production build. |
| `npm test` | Unit tests, including the 1,000-case verifier property test. |
| `npm run e2e` | Playwright end-to-end and accessibility (axe) checks. |
| `npm run eval -- --flags=none --split=holdout` | Evaluate a split in rules-only mode. |
| `npm run reliability` | 100 timed rules-only runs; writes `docs/reliability-log.md`. |

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and add either an `OPENAI_API_KEY` or `GOOGLE_GENERATIVE_AI_API_KEY`. Google uses `GOOGLE_GENERATIVE_AI_MODEL` when set, defaulting to `gemini-3.8-flash`. The former hard-coded `gemini-2.0-flash` model has shut down; see [Google's model lifecycle page](https://ai.google.dev/gemini-api/docs/deprecations) and [current model list](https://ai.google.dev/gemini-api/docs/models).
3. Start the app with `npm run dev`.

The app can also start without a provider key. In that case it uses the local rules-only analyzer and labels the result **limited**.

## Evaluate

Add labelled cases under `eval/data/dev/` or `eval/data/holdout/`, then run `npm run eval -- --flags=none --split=dev` (or `--flags=all --split=holdout`). Results are printed as a table and saved under `eval/results/`.

Reply-loop fixtures in `eval/data/replies/` are also scored as `resolvedRate`. Reply proposals remain pending until accepted in the Questions panel.

## Stack

Next.js 14 App Router, TypeScript, Tailwind CSS, Vercel AI SDK, Zod, and OpenAI or Google Generative AI.

## Project notes

- [Final report](REPORT.md)
- [Contributing](CONTRIBUTIONS.md)
- [Privacy](PRIVACY.md)
- [Accessibility](ACCESSIBILITY.md)
- [Reliability log](docs/reliability-log.md)
- [User testing](docs/user-testing.md)
- [AI disclosure](DISCLOSURE.md)
