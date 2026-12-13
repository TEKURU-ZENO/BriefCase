# Changelog

## 2026-12-13

Round 3 · Improvement 1 — a reply and scope-change loop that works without AI.

- Added `lib/replyRules.ts`: deterministic extractors resolve a client reply with no provider key. Each proposed change quotes a verbatim span of the reply and is re-verified by `lib/verify.ts`. Wired into `replyPipeline` as the keyless path.
- Added `lib/scopeCheck.ts`: compares a later client message against the agreed brief (confirmed items) and flags new deliverables, pages, features, integrations or platforms, plus a changed deadline or budget. Every flag quotes the new message and names the brief line it affects; nothing changes the brief until accepted.
- Added a "Check a new message" panel to the UI, wired the reply loop to work keyless, and removed the "needs AI" note. The limited-mode banner now reads "Rules engine · no AI · nothing stored".
- Added 12 `eval/data/scope` cases (8 with real changes, 4 without) and scope precision/recall to `eval/run.ts`; captured honest `r3-before` / `r3-after` results. Reply resolution on the 10 pairs: 0% → 100% with no key; scope precision/recall 100% on the 12 cases.
- Added 12 unit tests (`tests/replyRules.test.ts`, `tests/scopeCheck.test.ts`); 64 Vitest cases pass.

## 2026-12-08

- Corrected verifier source offset, downgrade, and duplicate question test expectations; all 42 Vitest cases pass.
- Added a committed npm lockfile and ignored TypeScript build metadata.
- Added 20 second API model timeouts and per client in process request limits.
- Reworked formal question phrasing and mapped redacted quote matches back to original text.
- Added architecture, contribution, privacy, accessibility, and user testing notes.

## 2026-12-06

- Initial app snapshot: `f434972` (“Scaffold BriefReady app”). The project was initialized as Git after the workspace implementation already existed, so the first commit contains the complete initial snapshot.
