# Prediction

### Prediction contract

Interface: `evaluate(periodHistory, gaps, context, referenceDate, policy) -> results`. The input type admits only period records, incomplete gaps, contraception context, pause state, the [set cycle length](records.md#domain-records-and-invariants) and the prior forecast snapshot needed for passed-window behavior. Daily observations and encounters cannot be passed; this is enforced by the type and by a noninterference property test.

Outputs, each evaluated and returned independently:

| Output | Glossary term | Notes |
| --- | --- | --- |
| Possible-start window | Possible-start window | Onset uncertainty interval, not a bleeding span |
| Estimated ovulation date | Estimated ovulation date | Never confirmation |
| Fertile-window estimate | Fertile-window estimate | Never safe days, effectiveness or likelihood |
| Estimated cycle phase | Estimated cycle phase | Never mood/energy/productivity prediction |

Each result is one of:
- `available`: estimate value, uncertainty representation, provenance (policy ID/version, input data revision, reference date).
- `unavailable`: reason code from a closed set (for example insufficient history, incomplete history, unsupported variability, unsupported context, output not enabled), mapped to concise copy.
- `paused`: reason manual pause or hormonal contraception.

Rules:
- Pause (manual or contraception "Using") yields `paused` for every output and removes their reminder eligibility. Resumption re-evaluates from current data; stale snapshots are never reused.
- A policy is versioned. Until an output's P1 gate passes, its policy returns `unavailable: output not enabled`. **(product decision 2026-12-21)** With no usable recorded cycle length, the possible-start window starts from a 28-day cycle; dependent outputs follow from it. **(product-owner decision, 2026-12-31)** A set cycle length replaces the possible-start window with one day, and no other output uses it. The usual period length is never an input. No other default, ovulation offset, minimum-history number, variability limit or window width is defined in this spec; each P1 policy supplies them with a cited source.
- Passed window: when the reference date is after the snapshot's window end and no new start was recorded, the result keeps the past window (marked passed) and the check-in is offered. Daily advancement never rolls the window forward. Whether and when a new window is computed after a passed window is a P1 decision; the possible-start window's rule is in its [policy](prediction-policies.md#possible-start-window-policy-p1).
- A recorded period start after the snapshot's reference date closes the planning episode; the next evaluation starts a new one.
- Invalidation triggers: any period/gap correction, context or pause change, setting, changing or clearing the set cycle length, restore, policy version change. Invalidation discards the snapshot and marks reminder intent pending.
- Estimates never become observations, are never stored in observation stores and never leave the device except as approved reminder instructions.
- No remote model call, training telemetry or ML infrastructure.

Check-in **(approved spec choice)**: "Log period" opens period start entry. "Not yet" stores the answer and its local date in the forecast snapshot (not as an observation), hides the check-in for the rest of that calendar day, and changes no estimate. The check-in is offered again on later days while the planning episode remains passed and open. The check-in never triggers a push notification.
