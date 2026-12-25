- Title: Design approved - Direction {{L}} "{{name}}"
- Who: coding agent (frames, checks); product owner (direction choice and approval)
- Environment: local
- Commit: {{origin/main head the design was drawn against}}
- Covers: #{{n}} acceptance criteria {{list}}{{; U1 item <i> when it counts}}
- Steps:
  1. Compared {{k}} directions ({{A "name", B "name", C "name"}}) in {{r}} review rounds on the Design canvas, synthetic data only. The product owner chose direction {{L}}.
  2. Drew direction {{L}}'s {{count}} frames at 402x874 CSS px portrait on the page "Direction {{L}} · all states" rendered every frame in Playwright WebKit with `pnpm design:check` (exit 0), and opened every screenshot to check for clipping, overlap and safe areas.
  3. Computed WCAG 2.2 contrast ratios (sRGB relative luminance) for every new text and state-indicator color pair.
  4. The product owner reviewed the page, the copy, the token decisions and the open spec choices, and approved them on {{YYYY-MM-DD}}.
- Expected: every listed state drawn at 402x874 CSS px; text >= 4.5:1, large text and non-text >= 3:1; a non-color cue per state; every open choice decided.
- Observed:
  - [x] {{n}}·{{L}}-{{Screen}}-{{state}}: {{non-color cue, with key copy in quotes}}
  - Contrast: {{pair ratio, one per pair}}
  - Decisions: {{one per line, with the copy as approved and the rule it lands at}}
  - Token decision: {{one line per value `pnpm design:check` reported or moved, such as "shadow rgba(150, 50, 90, 0.18) 0px 4px 14px 0px: moved to `shadow-control`", "…: new token `shadow-icon`" or "…: accepted difference, <reason>"; "none" when it reported none}}
  - Not verified: {{rendering in the app, device, assistive technology}}
  - Open for build tickets: {{questions with their owner}}
- Result: pass
- Artifacts: canvas {{canvas URL}} (version {{canvas version}}); approved page {{page link}}
