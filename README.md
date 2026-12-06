# BriefReady

BriefReady turns a project request into a structured first brief, checklist, and set of client questions.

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
