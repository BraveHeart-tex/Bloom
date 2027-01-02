# Acceptance criteria by area

### Acceptance criteria

Each criterion is observable through the named seam. Stories map in parentheses.

#### Dates

(1)

- A1.1 An entry created at 23:59 local is assigned that day; at 00:00 the next. Changing the device timezone afterwards changes no stored or displayed date. (23, 83, 96)
- A1.2 December 1–5 has duration 5; February 28 to March 1 spans are correct in leap and non-leap years; impossible dates are rejected at command and import. (24, 26)

#### Period history

(2)

- A2.1 Recording a start without an end leaves end unknown indefinitely; Today and Insights never show an end, a duration or "ongoing". (16, 23)
- A2.2 End before start, a new or changed start after the device-local today, or a new or changed end more than 14 days after it, returns `invalid`; an overlapping period returns `conflict` naming the other period; nothing changes in either case. (26, 27)
- A2.3 Flow, No flow, Spotting noticed or No spotting noticed entries on any date never change period boundaries; spotting before a start does not move it. (34, 35)
- A2.4 Marking a gap excludes its interval from start-to-start intervals in Insights and from prediction inputs; editing or deleting an anchor either re-anchors atomically or returns `resolution-required`. (30–32, 75)
- A2.5 A period whose last day is today or later shows its dates on Today with no duration and no "ongoing"; from the day after its last day it reads as a recorded period, with no prompt. (23a)
- A2.6 With a usual period length set, a new period's last day is filled in only when it is today or later, and is stored only as the user saves it; without one nothing is filled in. (23b)
- A2.7 Onboarding opens once, only for an account with no recorded period and neither length set; after it is closed in any way it does not open again for that account on that device, confirmed answers stay, and skipped ones stay not set. (12)

#### Observations and encounters

(2)

- A3.1 Each approved field stores exactly the approved values; blank remains unknown after save, reload, migration and backup round trip. (33–41, 47)
- A3.1a Spotting stores exactly Spotting noticed, No spotting noticed or not recorded; Spotting noticed stores no color or exactly one of Light red, Red, Dark red and Brown, and no other state stores a color; tapping the selected option clears it to not recorded, with its color; each state survives reload, migration and backup round trip and coexists with every flow value. (34, 34a)
- A3.2 Mixed exclusive discharge sets are rejected by command and import; the UI clears other choices when an exclusive one is selected. (41)
- A3.3 Two encounters on one date keep independent details; blank protection differs from No method used; blank orgasm differs from No and Unsure. (50–53)
- A3.4 Disabling the section hides tools, entries and markers everywhere while records remain and are included in backups; re-enabling restores them. Encounter details never appear on Today, Calendar cells or notifications. (55–58)
- A3.5 Recording any encounter method leaves the ongoing contraception setting unchanged. (60)

#### Autosave

(2)

- A4.1 Saved feedback is announced only after `committed`; injected storage failure shows unsaved with retry and no saved message; closing the view never discards a committed change. (43, 45)
- A4.2 Undo is offered only when the last committed change erased two or more answers: None noticed or Not sure replacing two or more discharge textures, or removing a symptom that has a severity. It reverses the last committed change via an inverse command, which restores them all; undo after an intervening change returns `conflict`. (44)

#### Insights

(1, 2)

- A4a.1 Cycle-length and period-duration averages appear only with at least 3 eligible values, always with count and range, labeled as summaries of recorded history; with fewer, individual values and count are shown without an average. (74a)
- A4a.2 Intervals containing an incomplete gap, including at an open boundary, and periods with unknown end or a last day that has not passed are excluded from averages, ranges and counts and listed with their dates and reason; the current cycle is neither counted nor listed; no other value is dropped. (75)
- A4a.3 Averages never appear on Today, Calendar estimates or reminders, never use estimate styling or forecast wording, and are not inputs to prediction evaluation (type-enforced). (74a)
- A4a.4 Symptom summaries show days recorded present and their dates only; unrecorded days are not counted as absence; no causal or pattern statement is rendered. (74b, 76)

#### Prediction

(1, gated by P1)

- A5.1 With every output's policy not enabled, all outputs return `unavailable: output not enabled` and no estimate or estimate-based reminder appears anywhere.
- A5.2 Manual pause or contraception "Using" returns `paused` for all four outputs; logging remains available; reminder instructions for them are removed on next reconciliation. (21, 62, 63)
- A5.3 Resuming re-evaluates from current data; the previous snapshot is never shown again. (64)
- A5.4 From the day after the expected start, Today counts the days the period is late and offers the check-in; advancing the reference date by any number of days does not move the expected start; Not yet changes no records or results. (18, 19)
- A5.5 Any period/gap correction, context change, pause change, restore or policy version change discards the snapshot and marks reminders pending. (70)
- A5.6 For each output, once P1 defines criteria: supported inputs produce `available` with basis and provenance; each documented unsupported condition produces the documented `unavailable` reason. (14, 22, 66, 67)
- A5.8 Every output uses the same cycle length: the set cycle length, then the recorded average, then 28 days. Setting, changing or clearing it changes every output together. (17a)
- A5.9 The next period, ovulation and the phase change are each one date, and no screen, sheet, mark or reminder shows a range of possible dates. (17, 67, 69)
- A5.10 Calendar marks the next 3 expected periods, and none after the late one while a period is late. (17b)
- A5.7 No rendered text in Today, Calendar, Insights, reminders or derived output contains safe-day, effectiveness, probability, confirmed-ovulation or phase-to-feeling language (wording regression list maintained with the copy). (68, 69)

#### Access

(2, 4, E2E; gated by A1)

- A6.1 Non-allowlisted email cannot obtain a session; an unverified email, or a different Google subject for an approved email, is denied.
- A6.2 After sign-in, offline cold start opens local history even after the 7-day session expires; remote operations queue. (3)
- A6.3 After sign-out, no tab can read, write or display that account's history; a replayed old cookie or delayed session response does not lift the fence; only a new explicit sign-in by the same email does. (4, 6, 7)
- A6.4 A second approved email on the same device sees only its own database; the first account's projections are disposed before render. (5)
- A6.5 CSRF/Origin, wrong content type, oversized body, user-supplied account ID and cross-account requests are rejected with safe codes.

#### Backup

(3; gated by B1)

- A7.1 Export followed by restore reproduces every record and field, including hidden encounters, with identical dates when export and restore device timezones differ. (90, 96)
- A7.2 Wrong password, tampered header or ciphertext, different owner, unsupported version, oversize/over-work-factor file, invalid records, quota failure and interruption each fail with the defined result and leave the current dataset byte-for-byte equivalent. (95)
- A7.3 Preview shows backup date and summary, warns when local data is newer, offers export, and requires confirmation; a local change during preview forces a new preview. (93)
- A7.4 After restore, dataset generation advanced, forecasts recomputed, reminder intent pending; no sessions, registrations or secrets imported. (97)
- A7.5 No backup byte, password or key appears in any network request during export or restore (egress inspection).

#### Deletion

(2, 4)

- A8.1 Offline delete erases all local health stores immediately and shows remote deletion pending; reconnect sends the cleanup; completion is shown only after acknowledgement; eligibility remains. (98, 99)
- A8.2 Cleanup succeeds via capability after the session expired; an old-epoch capability cannot affect a newer epoch.

#### Reminders

(1, 2, 4, E2E, device; gated by N1, N2, R1)

- A9.1 Reminders are off by default; permission is requested only after an explicit enable action. (77)
- A9.2 Generated instructions contain only the approved fields; generic template carries no category or dates; detailed parameters appear only with opt-in. (80)
- A9.3 Paused, unavailable, passed or signed-out states produce zero instructions after reconciliation. (82)
- A9.4 Schedule respects ≤ 16 instructions, ≤ 60 days, current episode; DST nonexistent/repeated times resolve per policy and send once. (83)
- A9.9 The period reminder is due 2 days before the expected start, unless the user chose 0, 1 or 3 days. (79a)
- A9.5 Concurrent replacements, duplicate request IDs, out-of-order revisions and overlapping Cron claims leave exactly one consistent schedule; a stale device cannot reclaim routing after handover. (85)
- A9.6 Transient errors retry with backoff within the deadline and ≤ 5 attempts; Retry-After respected; expired work dropped; invalid destination disables routing. (89)
- A9.7 Offline changes show pending updates until acknowledged. (84, 87)
- A9.8 Notification click opens Today; a signed-out user remains signed out. (88)

#### PWA

(E2E, device; gated by W1)

- A10.1 Installed app cold starts offline with all routes and logging after offline readiness is shown. (101, 102)
- A10.2 Update never reloads during an uncommitted edit; old tabs keep working until quiesced; failed migration preserves data with recovery path. (103–105)
- A10.3 Quota/storage denial shows actionable non-sensitive feedback and no false saved state; evicted store offers restore or new history. (106, 107)

#### Accessibility

(E2E, automated; gated by U1)

- A11.1 At the primary visual viewport, automated accessibility checks pass on every listed state of Today, Calendar (including day reading/selection), Insights, logging, dialogs and Settings: axe reports no violations; keyboard order, visible focus and dialog focus return; accessible names, form labels, validation errors and save-result announcements; primary touch-target size; reduced-motion rendering. (108–110, 112)
- A11.2 Recorded, estimated, late, selected and error states are distinguishable in grayscale screenshots at the primary visual viewport.

#### Privacy and operations

(E2E, Worker, CI; gated by T1, O1, R1)

- A12.1 With synthetic sensitive markers in every store, triggered storage, prediction, backup and network failures produce no marker in Worker logs, metrics, provider reporting or any outbound request beyond approved reminder fields. (115)
- A12.2 No route, endpoint or role can read health history; the API surface equals the [operation table](server.md#server-api-contract). (114)
- A12.3 Built artifact contains no remote script references; CSP header enforced on every response; outbound destinations per runtime match the allowlist.
- A12.4 Each CI gate fails on a seeded representative violation; CI runs every gate on every push to `main` and a failure marks the commit red. (118, 119)
