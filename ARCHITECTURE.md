# Architecture

BriefReady is a Next.js 14 App Router application. The client interface is in `app/page.tsx`; server endpoints are `app/api/analyze/route.ts` and `app/api/reply/route.ts`. There is no database or authentication layer.

## Analysis path

`analyzeRequest` in `lib/pipeline.ts` is shared by the analyze route and offline evaluator. It masks common secrets before an optional Vercel AI SDK model call, validates model output with Zod, retries once, and falls back to rules only mode if there is no key or generation fails. With `VERIFY`, `lib/verify.ts` checks quotes and maps offsets back to the original text. With `SCHEMA_SLOTS`, type detection, vague term detection, configured slot completion, and prioritized questions add structure. Missing items can only come from `lib/rules/slots.json`.

`REPLY_LOOP` enables proposed updates for unresolved items. Reply proposals are checked against the redacted reply, mapped back to original offsets, and returned as suggestions. The client state changes only after acceptance.

## Supporting modules

- `lib/schema.ts`: Zod input and output schemas.
- `lib/redact.ts`: email, phone, and common provider key masking with an offset map.
- `lib/brief.ts`: confirmed only brief and checklist output.
- `lib/questions.ts`: ranked, deduplicated questions and tone rendering.
- `lib/flags.ts`: `VERIFY`, `SCHEMA_SLOTS`, and `REPLY_LOOP` switches.
- `eval/run.ts`: dataset runner using the shared analysis pipeline.

Each API route has a 20 second model request timeout and a process local per client limiter. The limiter is best effort and resets when the server process restarts; deployments should also configure platform level request limits.
