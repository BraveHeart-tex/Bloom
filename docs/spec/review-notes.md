# Specification review notes

## Further Notes

### Interpretations (approved in specification review; no material contradiction found)

- "Do not infer a past period is complete merely because a later one exists" is read as: a later period never establishes an earlier period's end date. Interval completeness for cycle length rests on the absence of an incomplete-gap marker, as the glossary and architecture define; P1 may add robustness rules for prediction input.
- "Ongoing hormonal contraception" not set is treated as not pausing; only an explicit "Using" pauses. P1 decides per output whether fertility/phase eligibility requires the context to be explicitly answered. Discovery forbids sexual questions in onboarding; contraception context stays in Settings unless a future product decision changes onboarding.
- Phase-reminder events are defined by the [P1 phase policy](prediction-policies.md#estimated-cycle-phase-policy-p1) rather than by a fixed four-phase model, because research shows the four-part model is an educational simplification.
- "Delete tracking data removes server reminder records" and "preserves approved access" are satisfied by deleting route, instructions and control metadata while keeping account eligibility.

### Specification review outcome

Approved by the product owner on 2026-12-20 ([provenance](../discovery/period-tracker.md#specification-review-refinements)):

- Approved spec choices: overlap rejection with explicit conflict resolution; optional Solo/Partnered classification; undo limited to the most recent change; Not yet dismisses the check-in for the current day; period reminder timing and default; phase reminder frequency restrictions; optional backup export before deletion; verified protection-method vocabulary.
- Refinements applied: three-state spotting (Spotting noticed, No spotting noticed, not recorded); Insights averages with range and count under explicit eligibility rules.
- The four interpretations above are approved.

The remaining spec choices (gap resolution-required flow, generic reminder template copy, the 3-value minimum for displaying an Insights average, and the protection-method grouping presentation) were approved in U1 review on 2026-12-22 ([#15](https://github.com/BraveHeart-tex/Bloom/issues/15)) and are recorded at their rules.

### Suggested delivery order for `/to-tickets`

Dependencies, not tickets:

1. Repository foundation and O1 enforcement skeleton (workspace, `pnpm verify`, CI gates, import rules, comment policy, dependency review, CSP scaffold) and T1 inventories started.
2. Domain dates and record validation (seam 1), then local store, commands, projections and migrations framework (seam 2).
3. Access and session (Worker auth, D1 schema, client access state machine, fence) with A1 device spike early.
4. Core UI: onboarding, Today states, period logging, Calendar, day detail, daily observations, autosave/undo; U1 concepts before visual tokens.
5. Gaps, Insights, sexual-activity section, Settings context/pause.
6. Prediction framework with result types and all outputs `not enabled`; P1 research and evaluation per output in parallel, then enabling outputs one at a time.
7. PWA worker, offline readiness, update coordination (W1 device evidence).
8. Backup format, export, restore (B1).
9. Delete tracking data and pending cleanup.
10. N1 push integration spike, then reminder planning, API, scheduler, retention sweeps (N2, R1).
11. Privacy egress suite, operations alerts, rollback rehearsal, release evidence (T1, O1, R1 completion).

Vertical slices should cut through UI, local commands and domain together where possible; gate-evidence work (P1 research, device protocols, provider inventories) can be separate tickets labeled for human evidence collection where real hardware or provider dashboards are needed.
