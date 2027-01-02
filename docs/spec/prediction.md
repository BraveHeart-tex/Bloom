# Prediction

### Prediction contract

Interface: `evaluate(periodHistory, gaps, context, referenceDate, policy) -> results`. The input type admits only period records, incomplete gaps, contraception context, pause state, the [set cycle length and usual period length](records.md#domain-records-and-invariants) and the prior forecast snapshot needed for late-period behavior. Daily observations and encounters cannot be passed; this is enforced by the type and by a noninterference property test.

#### Outputs and results

Outputs, each evaluated and returned independently:

| Output | Glossary term | Notes |
| --- | --- | --- |
| Expected period | Expected period | One expected start and the days the period covers, for the next 3 cycles |
| Estimated ovulation date | Estimated ovulation date | One date per cycle, never confirmation |
| Fertile-window estimate | Fertile-window estimate | 6 days per cycle. Never safe days, effectiveness or likelihood |
| Estimated cycle phase | Estimated cycle phase | Never mood/energy/productivity prediction |

Each result is one of:
- `available`: estimate value, basis (the cycle length used and where it comes from), provenance (policy ID/version, input data revision, reference date).
- `unavailable`: reason code from a closed set (for example insufficient history, incomplete history, unsupported cycle length, period late, output not enabled), mapped to concise copy.
- `paused`: reason manual pause or hormonal contraception.

#### Rules

- Pause (manual or contraception "Using") yields `paused` for every output and removes their reminder eligibility. Resumption re-evaluates from current data; stale snapshots are never reused.
- A policy is versioned. Until an output's P1 gate passes, its policy returns `unavailable: output not enabled`. **(product decision 2026-12-21)** With no usable recorded cycle length, the expected period starts from a 28-day cycle. **(product-owner decision, #707, 2027-01-01)** Each output gives one answer, never a range of possible dates, by the [prediction rules](../agents/predictions.md). A set cycle length applies to every output. The usual period length decides only how many days an expected period covers. No other default, ovulation offset, minimum-history number, cycle-length limit or window length is defined in this spec; each P1 policy supplies them with a cited source.
- Late period: when the reference date is after the expected start and no new start was recorded, the period is late. The expected start stays where it was, the result counts the days since, and the check-in is offered. Daily advancement never moves the expected start forward, and no later cycle, ovulation date, fertile window or phase is shown until a new start is recorded ([policy](prediction-policies.md#expected-period-policy-p1)).
- A recorded period start after the snapshot's reference date closes the planning episode; the next evaluation starts a new one.
- Invalidation triggers: any period/gap correction, context or pause change, setting, changing or clearing the set cycle length or the usual period length, restore, policy version change. Invalidation discards the snapshot and marks reminder intent pending.
- Estimates never become observations, are never stored in observation stores and never leave the device except as approved reminder instructions.
- No remote model call, training telemetry or ML infrastructure.

#### Check-in

**(approved spec choice)** "Log period" opens period start entry. "Not yet" stores the answer and its local date in the forecast snapshot (not as an observation), hides the check-in for the rest of that calendar day, and changes no estimate. The check-in is offered again on later days while the period is still late. The check-in never triggers a push notification.
