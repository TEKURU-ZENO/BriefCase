# Changelog

## 2026-12-13

Round 3 · Improvement 1 — a reply and scope-change loop that works without AI.

- Added `lib/replyRules.ts`: deterministic extractors resolve a client reply with no provider key. Each proposed change quotes a verbatim span of the reply and is re-verified by `lib/verify.ts`. Wired into `replyPipeline` as the keyless path.
- Added `lib/scopeCheck.ts`: compares a later client message against the agreed brief (confirmed items) and flags new deliverables, pages, features, integrations or platforms, plus a changed deadline or budget. Every flag quotes the new message and names the brief line it affects; nothing changes the brief until accepted.
- Added a "Check a new message" panel to the UI, wired the reply loop to work keyless, and removed the "needs AI" note. The limited-mode banner now reads "Rules engine · no AI · nothing stored".
- Added 12 `eval/data/scope` cases (8 with real changes, 4 without) and scope precision/recall to `eval/run.ts`; captured honest `r3-before` / `r3-after` results. Reply resolution on the 10 pairs: 0% → 95.83% (23 of 24 proposals) with no key; scope precision/recall 100% on the 12 cases.
- Added 12 unit tests (`tests/replyRules.test.ts`, `tests/scopeCheck.test.ts`); 64 Vitest cases pass.

## 2026-12-13 · Improvement 2 — accuracy on more requests

- Widened `lib/extract.ts` to confirm stated-but-missed fields: word-number and bounded deadlines, "X is ready" content/asset ownership, exclusion-style scope boundaries, responsive support, bare SEO, analytics/email integrations, and hosting. Added explicit audience/goal and scope-cue extractors.
- Eval now prints vague recall as `N/A` when a case has no gold vague terms.
- Grew the corpus from 25 to 50 cases (15 dev + 10 holdout synthetic, disclosed in eval/SOURCES.md); a validation pass checked every synthetic label against the rules engine.
- False Missing on the original 10 real holdout cases: 13.01% → 8.70% (target ≤10%, met). Missing recall 89.01% → 87.91% (target ≥90%, reported honestly). Tuned on dev only; held-back cases untouched.

## 2026-12-13 · Improvement 3 — keyboard-first accessibility

- Added full keyboard navigation of the findings list: arrow keys move between cards, `Enter` views a source quote, `E` edits, `Esc` cancels. Each card is focusable with a descriptive `aria-label` and a visible focus ring.
- Added a keyboard shortcuts dialog (`role="dialog"`), reachable from the top bar and the `?` key; it moves focus to its close button, closes on `Esc` or backdrop, and restores focus.
- Added a polite `aria-live` region that announces the outcome of analyse, reply and scope actions, and moved focus to the findings heading after analysis so keyboard and screen-reader users land on the new content.
- Verified the layout at 375 px: no horizontal overflow, all controls within the viewport.
- Documented the keyboard model and an honest check log in `ACCESSIBILITY.md`; a manual screen-reader pass, an axe scan (scheduled with the Playwright setup), and formal usability sessions remain open and are marked as not done.

## 2026-12-13 · Reliability

- Added GitHub Actions CI (`.github/workflows/ci.yml`): type check, unit tests, eval on both splits, and `next build`, plus a second job that installs Chromium and runs the Playwright e2e and axe checks. Added the CI badge to the README.
- Added a 1,000-case property test for the verifier (`tests/verify.property.test.ts`): across random requests and quotes it holds the core rule that a confirmed item always carries a verified, in-bounds quote, that a genuine substring stays confirmed, and that a non-matching quote is never confirmed.
- Added Playwright end-to-end and accessibility tests (`e2e/app.spec.ts`): the analyse flow, keyboard navigation, the shortcuts dialog, and an `@axe-core/playwright` scan of the initial and analysed pages.
- Fixed every serious and critical colour-contrast failure axe found (25 muted text and badge colours darkened to clear 4.5:1 on the lightest surface); the e2e axe checks now pass with zero serious or critical violations.
- Added `scripts/reliability.ts` and `docs/reliability-log.md`: 100 timed runs of the rules-only pipeline (p50 1.5 ms, p95 3.7 ms) and a determinism check (same request, identical output three times over, 0 mismatches).
- Added a React error boundary (`app/error.tsx`) with a recovery action and a reminder that request text is never stored.

## 2026-12-13 · Usability

- Added "Copy as message": a friendly, ready-to-send client message built from the confirmed details and the open questions (`buildClientMessage` in `lib/brief.ts`, unit tested, no invented values and no em dashes).
- Added a device-local saved session: the request and its analysis persist in `localStorage` so a refresh picks up where you left off, with a "Clear" control in the top bar and a "Start fresh" link. Nothing is sent to a server; documented in `PRIVACY.md`.
- Added export: download the brief as Markdown, and a print or PDF view with dedicated print styles that show only the brief and the questions.
- Added a plain-language status banner after analysis that says how many details are set, how many need a client check, and what to do next.
- All new surfaces pass the axe contrast checks; added an e2e test for the status banner and the clear round-trip.

## 2026-12-13 · Evidence and report

- Added an `/evidence` page (`app/evidence/page.tsx`) that reads the committed eval JSON and the reliability log and renders the reply, scope, accuracy and reliability figures. Before/after accuracy is compared on the 10 real holdout cases (like for like), with the full synthetic-inclusive split shown separately and labelled. Linked from the app footer.
- Added `lib/evidence.ts` (pure aggregation and real-only filtering) with unit tests, so the page never hand-types a number.
- Added `REPORT.md`: privacy, security, accessibility, responsible design, limitations, and a three-stage roadmap.
- Expanded the README with the Improvement 3, Reliability and Usability sections, a scripts table, and links to the evidence page and report.

## 2026-12-08

- Corrected verifier source offset, downgrade, and duplicate question test expectations; all 42 Vitest cases pass.
- Added a committed npm lockfile and ignored TypeScript build metadata.
- Added 20 second API model timeouts and per client in process request limits.
- Reworked formal question phrasing and mapped redacted quote matches back to original text.
- Added architecture, contribution, privacy, accessibility, and user testing notes.

## 2026-12-06

- Initial app snapshot: `f434972` (“Scaffold BriefReady app”). The project was initialized as Git after the workspace implementation already existed, so the first commit contains the complete initial snapshot.
