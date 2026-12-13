# Accessibility

BriefReady is built to be usable without a mouse and legible without colour. This
note records what the interface does, what has been checked, and what has not.

## Implementation

- Native `button`, `input`, `textarea`, `select` and `label` elements throughout, so
  built-in keyboard behaviour and the accessibility tree come for free.
- Visible focus styles on every interactive element and on each finding card
  (`:focus-visible` outlines, not colour alone).
- Item status (confirmed / unclear / missing) is carried by text and an icon, never by
  colour on its own.
- Loading and error states use `role="status"` and `role="alert"` so they are announced.
- A polite `aria-live` region announces the result of each action ("Analysis ready. N
  confirmed details, M to explore.", reply and scope outcomes), so a screen-reader user
  hears what changed without hunting for it.
- After analysis, focus is moved to the findings heading (`tabIndex=-1`) so keyboard and
  screen-reader users land on the new content instead of staying on the button.
- Labels are never colour-only; micro-labels have text.

## Keyboard model

Every task can be completed with the keyboard alone.

| Key | Context | Action |
| --- | --- | --- |
| `Tab` / `Shift+Tab` | anywhere | Move through controls in reading order |
| `?` | anywhere | Open the keyboard shortcuts dialog |
| `Esc` | dialog open | Close the shortcuts dialog |
| `Arrow Up` / `Arrow Down` | on a finding card | Move focus to the previous / next finding |
| `Enter` | on a finding card | View the source quote for that item |
| `E` | on a finding card | Edit that item |
| `Esc` | editing an item | Cancel the edit |

The shortcuts dialog is reachable from the "Keyboard shortcuts" button in the top bar and
from the `?` key. It opens as a `role="dialog"`, moves focus to its close button on open,
closes on `Esc` or backdrop click, and returns focus to the page.

## What has been checked

- **Keyboard pass — done.** Walked the full flow (paste request, analyse, navigate
  findings with arrow keys, view a source quote with `Enter`, edit with `E`, cancel with
  `Esc`, open and close the shortcuts dialog) using only the keyboard, in the in-app
  Chromium browser pane, 2026-12-13. Focus was visible at every step, focus moved to the
  findings heading after analysis, and the live region announced each result. No focus
  traps or unreachable controls were found.
- **Responsive — done.** Verified at a 375 px wide viewport (2026-12-13): no horizontal
  overflow (`scrollWidth === clientWidth`), and every control, including the top-bar
  shortcuts button and the primary action, stays within the viewport.

## What has not been done

These need a person and are not claimed as complete:

- **Screen-reader pass (NVDA / VoiceOver).** The ARIA wiring above is in place, but a
  manual screen-reader walkthrough has not been run. Record reader, browser, date,
  findings and fixes here after a real session.
- **Automated axe scan.** `@axe-core/playwright` is scheduled with the Playwright setup in
  the reliability work; add the tool version, date, violations and remediation here after
  the first scan. No axe scan has been run yet.
- **Formal usability testing.** See `docs/user-testing.md`. No participant sessions have
  been completed; the results table there is still pending.

Do not claim WCAG conformance based on the implementation alone.
