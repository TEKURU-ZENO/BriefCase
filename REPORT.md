# BriefReady — final report

BriefReady turns one pasted client request into a labelled set of details
(confirmed, unclear, missing), a brief, a checklist, and prioritised client
questions. Its guiding rule is to never present an assumption as a fact: a
confirmed detail must quote the request verbatim, and that quote is verified in
code before it is shown.

This report covers how the system handles privacy, security, accessibility, and
responsible design, what it does not do, and where it would go next. Figures are
read from the committed evaluation runs and the reliability log; see
[/evidence](https://brief-case-silk.vercel.app/evidence), [README.md](README.md),
and [CHANGELOG.md](CHANGELOG.md).

## Privacy

- No database, no accounts, and no logging of request text on the server. Request
  text is processed in memory for the current request only.
- The provider key is read on the server and never exposed to the client. There is
  a 6,000 character input limit and a per-process request limiter.
- When a provider key is configured, emails, phone numbers, and recognisable API
  keys are masked before any text is sent to the model, and quote offsets are
  mapped back to the original text for the user's own results.
- A saved session (the request and its analysis) is kept in the browser's own
  `localStorage` so a refresh resumes work. It stays on the device, is never sent
  to a server, and a Clear control removes it. This is documented in
  [PRIVACY.md](PRIVACY.md) and surfaced in the UI, so the "nothing stored" claim
  about the server stays accurate while the local draft is disclosed plainly.

## Security

- The only secret is the provider key, held server-side, never in a
  `NEXT_PUBLIC_` variable.
- All model output is validated with Zod. On a schema failure the pipeline retries
  once, then falls back to the rules-only engine, labelled "limited".
- The verifier is the trust boundary: a confirmed item without a quote that exists
  in its source is downgraded, so the model cannot assert an ungrounded fact. A
  1,000-case property test exercises this rule across random inputs.
- Dependencies are pinned with a committed lockfile, and CI runs on every push and
  pull request.

## Accessibility

- Native form controls, visible focus styles, and status conveyed by text and icon
  rather than colour alone.
- Full keyboard operation of the findings list, a `?` shortcuts dialog, a polite
  `aria-live` region announcing each result, and focus moved to the results after
  analysis.
- Every serious and critical colour-contrast failure reported by axe was fixed; the
  `@axe-core/playwright` scan of the initial, analysed, and evidence pages passes
  with zero serious or critical violations.
- Verified: a keyboard-only pass and a 375 px responsive check (logged in
  [ACCESSIBILITY.md](ACCESSIBILITY.md)). Not yet done, and marked as such: a manual
  screen-reader pass and formal usability sessions with ratings.

## Responsible design

- Honesty over coverage. The app labels what it cannot verify as unclear or
  missing rather than guessing, and the brief shows "To be confirmed" for anything
  the request did not state.
- The evaluation is reported without inflation: the held-out headline uses the 10
  real public cases, the 25 synthetic cases added for breadth are disclosed in
  [eval/SOURCES.md](eval/SOURCES.md), and a recall figure that fell slightly short
  of target is reported as measured, not tuned against the held-back set.
- The product works fully without a model. The deterministic path is the default,
  and each AI improvement is behind a flag that can be turned off while the app
  still runs.
- No fabricated evidence: source URLs were not invented for synthetic cases, and
  human-only checks (screen-reader, tester SUS, demo video) are left as open items
  rather than claimed.

## Limitations

- The evaluation corpus is small (50 analysis cases, 10 reply pairs, 12 scope
  cases). It is a pilot, not a strong quality claim.
- No provider-backed before/after has been recorded, because no model key was
  available; the reported numbers measure the rules engine, not the model path.
- Missing recall on the 10 real holdout cases is just under the 90 percent target.
- The rules engine is tuned to English and some Hinglish cues; other languages are
  weaker.
- Screen-reader and multi-tester usability evidence is not yet collected.

## Roadmap

Three stages, each shippable on its own.

1. **Close the evidence gap.** Record a provider-backed before/after with a real
   key, grow the held-out corpus with more real, source-linked requests, and
   complete the manual screen-reader pass and a small round of usability sessions
   with ratings. Goal: move from a pilot to a defensible quality claim.
2. **Deepen the loop.** Let an accepted reply or scope change flow back through the
   brief, checklist, and questions in one step; add per-slot confidence and a short
   "why this matters" for every open item; support exporting the brief and questions
   together as a client-ready packet. Goal: fewer manual steps from request to a
   shared brief.
3. **Make it a workspace.** Optional, privacy-preserving saved projects (still no
   request-text logging by default), a lightweight review mode for a second person,
   and connectors to send the brief or questions to the tools a studio already uses.
   Goal: fit the way small teams actually run intake, without weakening the privacy
   stance.
