# BriefReady – agent rules

Product: user pastes one client project request; app returns items labelled
confirmed | unclear | missing, a brief, a checklist and prioritised client questions.

Hard rules
- Never present an assumption as fact. A confirmed item MUST have a quote that exists
  verbatim in the request (verified in code, lib/verify.ts). Missing items never have
  a quote and never get a value in the brief; brief shows "To be confirmed".
- Model output is validated with Zod (lib/schema.ts). On failure retry once, then fall
  back to rules-only mode (lexicon + slot checklist), clearly labelled "limited".
- Missing items come from lib/rules/slots.json for the detected project type, not from
  free model judgement.
- No database, no auth, no logging of request text. API key only on the server.
- Feature flags in lib/flags.ts: VERIFY, SCHEMA_SLOTS, REPLY_LOOP. Each improvement must
  work with its flag on and the app must still run with all flags off (baseline).
- TypeScript strict. Small pure functions in lib/, unit tests in tests/ with Vitest.
- Accessibility: keyboard reachable, visible focus, aria labels, labels never colour-only.
- Copy text in the UI: plain, friendly, no em dashes. Use your frontend skills available or else ask user to import if necessary. Make sure the UI is luxury and world class and not some gradient.

Structure
app/page.tsx                 three-pane UI
app/api/analyze/route.ts     POST {text} -> Analysis
app/api/reply/route.ts       POST {text, items, reply} -> proposed changes
lib/schema.ts lib/llm.ts lib/verify.ts lib/redact.ts lib/flags.ts
lib/rules/slots.json lib/rules/lexicon.json lib/detectType.ts lib/vague.ts
lib/merge.ts lib/questions.ts lib/brief.ts
eval/data/*.json  eval/run.ts  tests/