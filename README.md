# BriefReady

BriefReady turns a project request into a structured first brief, checklist, and set of client questions.

## Project links

- Live app: not deployed yet.
- Demo video: not recorded yet.

The initial repository history is one scaffold commit (`f434972`, “Scaffold BriefReady app”). The starting workspace was delivered as a complete implementation before Git was initialized, so that first snapshot could not be split into meaningful development commits without rewriting history. Subsequent changes are recorded in separate commits.

## Plan and implementation

The original plan was to scaffold the app, then develop quote verification, schema based missing slot checks, and a reply loop behind feature flags. The delivered app includes those three improvements, a rules only fallback, request redaction, a three pane interface, inline editing, and an evaluation runner. See [ARCHITECTURE.md](ARCHITECTURE.md) for the current flow and [CHANGELOG.md](CHANGELOG.md) for later work.

The evaluation set is still too small for a credible quality comparison, and no provider backed run has been recorded. Do not treat rules only results as evidence of the model path. Before/after table: pending labelled public requests and an authorized model provider key.

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and add either an `OPENAI_API_KEY` or `GOOGLE_GENERATIVE_AI_API_KEY`.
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
