# Presentation

### Presentation contracts

Navigation: bottom navigation Today, Calendar, Insights; Settings via a separate button on Today only, with a link back to Today and no bottom navigation on Settings; nested logging views. No sensitive data in route parameters, query strings, notification URLs or document titles; selected calendar date is local UI state.

Today states (each must be demonstrable in U1 review):
1. No history: empty state with Record period action. This is the onboarding: there is no separate question screen or skip action **(product-owner decision, 2026-12-25)**.
2. Period recorded, end unknown: start date and Add last day action; no ongoing-bleeding assertion and no "day N of your period" wording. A quieter action records a new period and leaves this one's end unknown **(product-owner decision, 2026-12-25)**.
3. Possible-start window available: headline in the form "Your period may start December 24 to 28" (illustrative copy).
4. Window passed: past estimate retained and labeled, plus check-in.
5. Paused: estimates paused (manual or contraception), logging available, how to resume.
6. Unavailable: concise reason.
7. Secondary: ovulation/fertile/phase result in its own state; never the focal point; no encounter details.
8. Period ended, possible-start output not enabled: the last period's dates and duration, with Record period action. Once that output is enabled, states 3 to 6 take its place **(product-owner decision, 2026-12-25)**.

Calendar: month view; day cells distinguish recorded period days (by period span), Spotting noticed (No spotting noticed shows no spotting marker but counts as observation presence), observation presence, estimates, passed estimates, incomplete gaps, and (if enabled) a discreet encounter-presence marker with no detail. Each distinction uses shape/pattern/text as well as color. A day opens day detail with all entries and edit actions. Do not declare an ARIA grid unless its keyboard and screen-reader behavior is implemented.

Insights: period history list, recorded start-to-start intervals, known period durations, symptoms alongside dates, and the summaries defined in Insights summary eligibility (average where eligible, range, count, visible exclusions). Averages are labeled as summaries of recorded history and are visually and verbally distinct from estimates; they never use estimate styling, "may", "expected" or "next". No causal or recurring-pattern claims, no fertility or encounter analytics.

Copy: natural, polished, economical English; explanation only where it resolves ambiguity, uncertainty, consequence or decision. UI copy uses no middle dots or dashes as separators; ranges read "December 24 to 28" and separate facts get their own line or element **(product-owner decision, U1 refinement #85, 2026-12-22)**. Never "safe", "confirmed ovulation", probabilities or phase-to-feeling claims. Visual direction per discovery; exact tokens only after concepts pass U1. shadcn/Base UI defaults are starting code, not the design.

Primary visual viewport **(product-owner decision, 2026-12-20)**: iPhone 17 in portrait, 402×874 CSS pixels, in iOS Safari and the installed standalone PWA. These are CSS viewport dimensions, not physical screen pixels. Visual concepts, design reviews, visual screenshots and visual acceptance criteria target this viewport; visual verification needs no device-size matrix. It constrains visual design verification only and does not replace the W1 supported-platform matrix (Supported platform).

Accessibility (mandatory, gate U1; scope per product-owner decision, 2026-12-20): an implementation responsibility of every affected UI change. Required: semantic HTML and appropriate ARIA; accessible names and labels for every control, state and save result; logical keyboard navigation, visible unobscured focus, dialog focus trap and return; sufficient contrast using WCAG 2.2 AA thresholds (text 4.5:1, 3:1 qualifying large text; non-text 3:1); form labels, validation and errors programmatically associated, with accessible status announcements for save results; primary touch targets ≥ 44×44 CSS px; reduced motion respected and motion never delays saving; no color-only meaning. Verified by automated accessibility checks where practical (axe plus reusable keyboard/focus, names/announcements, touch-target, reduced-motion and grayscale checks) at the primary visual viewport. Not required: manual VoiceOver testing, 200% text-scaling validation, dedicated accessibility certification and separate manual real-device accessibility evidence. Removing these verification activities does not relax any requirement above.
