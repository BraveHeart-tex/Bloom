# Reminder planning

### Reminder planning (client)

- Planning input: current forecast results, reminder preferences, local time and IANA zone, now. Only `available` results are eligible; `paused`/`unavailable` results and late periods produce no instructions.
- Period reminder **(approved spec choice)**: one reminder per planning episode, at the chosen local time, on the next expected start or a chosen lead of 1, 2 or 3 days before it; default 2 days before **(product-owner decision, 2026-12-31)**. Later expected periods get no reminder until they are the next one.
- Phase reminders **(approved spec choice)**: at most one reminder per estimated phase transition that the [P1 phase policy](prediction-policies.md#estimated-cycle-phase-policy-p1) defines (the estimated luteal start only), never on consecutive days, never mentioning fertility, pregnancy or encounter data; if a phase and period reminder fall on the same date, send one. Phase copy never prescribes feelings (for example, "Your luteal phase starts around today. Take things at your own pace." is illustrative).
- Turning reminders on offers the detailed text and leaves generic text chosen. The choice stays on the device: the server only receives instructions that already carry a template **(product-owner decision, 2026-12-31)**. Period text never mentions symptoms, which Bloom does not predict.
- Generic default text: one fixed template with no health category or dates: "You have an update in Bloom." **(approved spec choice, U1 2026-12-22)** Detailed text (opt-in): template ID plus the minimum parameters (the expected start; phase name). Changing the detail setting replaces the schedule; already accepted detailed pushes may still display.
- Bounds (proposed operational bounds, not biological rules, validated in N2): ≤ 16 instructions, ≤ 60 days ahead, within the current planning episode; delivery deadline 15 minutes after due; no indefinite roll-forward when the app is unopened. Exhausted/stale schedules are shown as such.
- DST: nonexistent local time moves forward by the gap; repeated local time uses the earlier occurrence, sent once; Temporal compatible disambiguation; tested.
- On foreground/resume: compare zone, time, preferences, data revision, permission and registration; replace schedule if changed.
