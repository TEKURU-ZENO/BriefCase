# BriefReady

BriefReady turns a project request into a structured first brief, checklist, and set of client questions.

## Project links

- Live app: [brief-case-silk.vercel.app](https://brief-case-silk.vercel.app/).
- Demo video: not recorded yet.

The deployment runs the rules engine with no model API key configured. The AI analysis and reply paths exist in the code, but are not enabled on the deployment. Adding a provider key to a self-hosted instance enables the AI path.

The initial repository history is one scaffold commit (`f434972`, “Scaffold BriefReady app”). The starting workspace was delivered as a complete implementation before Git was initialized, so that first snapshot could not be split into meaningful development commits without rewriting history. Subsequent changes are recorded in separate commits.

## Plan and implementation

The original plan was to scaffold the app, then develop quote verification, schema based missing slot checks, and a reply loop behind feature flags. The delivered app includes those three improvements, a rules only fallback, request redaction, a three pane interface, inline editing, and an evaluation runner. See [ARCHITECTURE.md](ARCHITECTURE.md) for the current flow and [CHANGELOG.md](CHANGELOG.md) for later work.

The source-linked evaluation set contains 25 paraphrased public requests. It is an initial pilot, still small for strong quality claims, and no provider-backed run has been recorded. Do not treat rules-only results as evidence of the model path. A provider-backed before/after comparison is pending an available model provider key.

### Rules-engine results (no API key configured)

These 2026-12-08 runs used all 25 labelled cases. No `OPENAI_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, or `.env.local` was available, so **every request ran in limited mode**. The table records the off/on comparison for the local fallback only; it does not measure model performance. Reply resolution is 0% because proposals require the model provider.

| Split | Rules engine | Ungrounded | Missing recall | False missing | Vague recall | Reply resolved |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Dev (15) | Before (flags off) | 0.00% | 97.64% | 26.29% | 0.00% | 0.00% |
| Dev (15) | After (flags on) | 0.00% | 92.91% | 24.42% | 100.00% | 0.00% |
| Holdout (10) | Before (flags off) | 0.00% | 92.31% | 24.49% | 0.00% | 0.00% |
| Holdout (10) | After (flags on) | 0.00% | 91.21% | 22.54% | 100.00% | 0.00% |

Machine-readable runs: [dev, flags off](eval/results/2026-12-08-none-dev.json), [dev, flags on](eval/results/2026-12-08-all-dev.json), [holdout, flags off](eval/results/2026-12-08-none-holdout.json), and [holdout, flags on](eval/results/2026-12-08-all-holdout.json). Source links and paraphrase notes are in [eval/SOURCES.md](eval/SOURCES.md).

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

- [Contributing](CONTRIBUTIONS.md)
- [Privacy](PRIVACY.md)
- [Accessibility](ACCESSIBILITY.md)
- [User testing](docs/user-testing.md)
- [AI disclosure](DISCLOSURE.md)
