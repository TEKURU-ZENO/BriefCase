# Contributing

## Local setup

1. Install the pinned dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and add one supported model provider key if you want model analysis.
3. Start the app with `npm run dev`.

Without a key, the app runs in labelled limited mode. Never commit `.env.local`, credentials, or user request text.

## Changes

- Keep domain logic in small functions under `lib/` and validate model output with Zod.
- Preserve exact source grounding. A model assumption must not become confirmed.
- Keep missing items tied to configured slots, and honor the feature flags.
- Update or add focused Vitest coverage when changing pure logic.
- Run `npm test -- --run` and `npx tsc --noEmit` before proposing a change.
- Use a short commit that describes one change. Do not squash or rewrite published project history.

## Evaluation data

Use public project requests, retain a source URL in `eval/SOURCES.md`, and label only details that the source explicitly says. Keep development and holdout requests separate; avoid putting holdout cases into prompt or rule tuning. Do not include personal contact details. Document paraphrases and omissions in the source notes.
