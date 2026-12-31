# Calendar dates and policy-gated predictions

Status: recommended, 2026-12-20. Amended 2026-12-21 by the [prediction approach decision](../discovery/period-tracker.md#prediction-approach-cited-calendar-estimates): methods and numbers come from cited per-output policies, not dataset validation. Amended 2026-12-31: the user may set their own cycle length, which gives the possible-start output one day instead of a range. It is a statement by the user, not a default or a cited number, and no other output uses it.

## Requirement

Historical assigned dates must survive timezone travel, migration and backup unchanged. Estimates must not become recorded observations, optional logging must not alter forecast dates, and period/fertility/phase outputs require separate cited policies and honest uncertainty. Variable cycles remain in scope.

## Decision

Store validated Gregorian `YYYY-MM-DD` values independently of audit instants. Use a small Temporal.PlainDate interface with a maintained polyfill when required by tested browsers. Calendar arithmetic counts dates, never elapsed 24-hour intervals. Reminder timezone conversion is separate.

Keep framework-independent TypeScript calculations with explicit reference date, period completeness/context and versioned policy inputs. Each output returns available/paused/unavailable with provenance and uncertainty. Preserve only the current planning snapshot needed for passed-window behavior. Invalidate stale estimates/reminders on relevant edits or context changes. The only default is a 28-day starting cycle when no usable recorded cycle length exists; every other rule comes from the output's cited policy.

## Evidence and alternatives

[Temporal.PlainDate](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainDate) directly represents date-only semantics; timestamp-first Date operations introduce timezone ambiguity. A manual arithmetic implementation is smaller initially but creates unnecessary correctness ownership.

The [approved research](../discovery/period-history-prediction-validation-research.md) distinguishes onset uncertainty from ovulation/fertile timing and documents limitations of calendar-only evidence. A simple transparent calendar method is preferred. Dataset-validated forecasting was the alternative; the product owner rejected it on 2026-12-21, accepting estimates as cited suggestions without measured accuracy.

## Risks and validation

Native Temporal availability must be checked on the supported matrix. Validate leap/month/year boundaries, inclusive duration, timezone-independent file round trips, pause/resumption, incomplete gaps, optional-log noninterference and retrospective edits. Bloom claims no biological validation; synthetic tests prove functional behavior only. Phase/fertility policies remain required MVP work; a rule with no citable source requires escalation, not feature omission. Gate P1 and the detailed domain contract are in the [architecture review](../architecture/README.md).
