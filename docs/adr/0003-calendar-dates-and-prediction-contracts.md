# Calendar dates and evidence-gated predictions

Status: recommended, 2026-12-20. Algorithms and numerical eligibility criteria remain validation gates.

## Requirement

Historical assigned dates must survive timezone travel, migration and backup unchanged. Estimates must not become recorded observations, optional logging must not alter forecast dates, and period/fertility/phase outputs require separate evidence and conservative uncertainty. Variable cycles remain in scope.

## Decision

Store validated Gregorian `YYYY-MM-DD` values independently of audit instants. Use a small Temporal.PlainDate interface with a maintained polyfill when required by tested browsers. Calendar arithmetic counts dates, never elapsed 24-hour intervals. Reminder timezone conversion is separate.

Keep framework-independent TypeScript calculations with explicit reference date, period completeness/context and versioned policy inputs. Each output returns available/paused/unavailable with provenance and uncertainty. Preserve only the current planning snapshot needed for passed-window behavior. Invalidate stale estimates/reminders on relevant edits or context changes. No default 28-day cycle, fixed day-14 ovulation, or clinical threshold is selected.

## Evidence and alternatives

[Temporal.PlainDate](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainDate) directly represents date-only semantics; timestamp-first Date operations introduce timezone ambiguity. A manual arithmetic implementation is smaller initially but creates unnecessary correctness ownership.

The [approved research](../discovery/period-history-prediction-validation-research.md) distinguishes onset uncertainty from ovulation/fertile timing and documents limitations of calendar-only evidence. A simple transparent baseline is preferable to complex modeling unless held-out evaluation demonstrates a material benefit. Neither a published cohort criterion nor an estimated label validates a product's numerical rule.

## Risks and validation

Native Temporal availability must be checked on the supported matrix. Validate leap/month/year boundaries, inclusive duration, timezone-independent file round trips, pause/resumption, incomplete gaps, optional-log noninterference and retrospective edits. Biological validity needs reference evidence beyond synthetic tests. Phase/fertility validation remains required MVP work; failure requires escalation, not permanent feature omission. Gate P1 and the detailed domain contract are in the [architecture review](../architecture/README.md).
