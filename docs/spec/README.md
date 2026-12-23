# Bloom MVP implementation specification

Status: **approved specification**, 2026-12-20, including the product owner's [specification review refinements](../discovery/period-tracker.md#specification-review-refinements). Derived from approved discovery and the accepted architecture review. Ready for `/to-tickets`. No application code, tooling, scaffolding or tickets exist. Every validation gate named here is **unpassed**; nothing in this document asserts that a gated capability already works.

## Authority and how to use this spec

This spec turns approved decisions into observable behavior, invariants, contracts, failure handling and acceptance criteria. It does not replace the sources that own those decisions; when a ticket needs rationale or exact provider/library evidence, follow the link instead of re-deriving it.

| Source | Owns |
| --- | --- |
| [Discovery decisions](../discovery/README.md) | Approved product behavior and scope |
| [Engineering standards](../discovery/engineering-standards.md) | Mandatory privacy, prediction, accessibility, calendar-date and quality policies |
| [Validation scenarios](../discovery/validation-scenarios.md) | Required behavior scenarios and engineering-owned gates |
| [Architecture review](../architecture/README.md) | Technical direction, threat model, retention table, gate table |
| [ADR 0001](../adr/0001-local-health-history-and-minimal-reminder-data.md) to [ADR 0006](../adr/0006-client-schedules-and-bounded-push-delivery.md) | Consequential decisions (ADR 0004 trust model is accepted; others recommended and gated) |
| [Glossary](../../GLOSSARY.md) | Domain vocabulary; use it in tickets, code names and tests |
| [Interview record](../discovery/period-tracker.md) | Provenance (Q-numbers) only |

Precedence: discovery owns behavior, architecture/ADRs own technical choices, this spec owns how they are decomposed into contracts and acceptance criteria. If a ticket finds a material contradiction between them, stop and surface it; do not resolve it silently.

Decisions made here that the sources left to engineering are marked **(spec choice)**; those the product owner approved in specification review are marked **(approved spec choice)** and carry the same weight as discovery decisions. Remaining spec choices may be refined by U1 design review or gate evidence without a new product decision, provided they stay within approved scope.

## Problem Statement

An adult who tracks their own period, including variable cycle timing, wants to be prepared for their next period and remember their personal patterns with very little effort. Mainstream trackers store reproductive health history in the cloud, collect analytics, present estimates with false precision (fixed 28-day cycles, a single "ovulation day", implied safe days), blur what the user reported with what the app guessed, and assume daily engagement. The user needs a private, trustworthy companion on their iPhone that keeps health history on the device, works offline, is honest about uncertainty and missing information, sends discreet optional reminders, and can be recovered on a replacement phone only by its owner, without the operator being able to inspect anyone's history.

## Solution

Bloom is an installed iPhone Home Screen PWA, in English, for a small email allowlist of approved users. After one online sign-in, the user can view, log and correct history offline. Period start dates alone provide core value: Today shows where the user is with their period and, when evidence supports it, a possible-start window such as "Your period may start December 24 to 28." Optional daily observations (flow, spotting, symptoms, mood, energy, discharge) and an opt-in sexual-activity section are descriptive and never change forecast dates. Calendar holds dated entries and corrections; Insights summarizes recorded history with incomplete data visible.

Estimates (possible-start window, estimated ovulation date, fertile-window estimate, estimated cycle phase) are always visibly distinct from recorded observations, each follows its own documented, cited policy, and each is unavailable rather than invented when its policy cannot support the data, when the user has paused predictions, or when ongoing hormonal contraception is set. Reminders are off by default, generic by default, occasional for phases, and routed to one active device. Full history stays in account-local browser storage; the server holds only identity, session and minimal upcoming reminder metadata under bounded retention. Recovery is a user-saved, password-encrypted backup file, encrypted and decrypted on-device and restorable only by the same approved email.

## User Stories

### Access and accounts

1. As an approved user, I want to sign in once online with my allowlisted email and a one-time code, so that I can start using Bloom without managing another password.
2. As a person whose email is not allowlisted, I want a clear, non-revealing refusal, so that I know I cannot use the app without learning anything about other users.
3. As an approved user, I want to keep viewing, logging and editing my history offline after setup, even after my online session expires, so that connectivity never blocks tracking.
4. As an approved user, I want sign-out to keep my history on the device but hide it until I sign in online again with the same email, so that signing out is not deletion.
5. As an approved user sharing a device with another approved user, I want my history never shown to them after I sign out and they sign in, so that our records stay separate.
6. As an approved user, I want sign-out to take effect in every open tab immediately, so that a background tab cannot keep showing or writing my history.
7. As an approved user, I want an old session cookie or a delayed response never to silently reopen my history after sign-out, so that sign-out is trustworthy.
8. As an approved user who signs out offline, I want reminders paused and the pending server change shown, so that I understand reminders may still arrive until I reconnect.
9. As an approved user whose access is removed, I want server operations to stop and local access to end once the app learns of it, so that removal is honored where possible.
10. As an approved user, I want the app to be honest that anyone with my unlocked phone and the signed-in app can see my history, so that I do not assume a protection that does not exist.
11. As an approved user, I want the app's local storage status (persistent or best-effort) explained honestly, so that I know to keep an encrypted backup.

### Onboarding and Today

12. As a new user, I want onboarding to ask only for my most recent period start if I know it, and let me skip, so that I can start immediately.
13. As a new user who skipped, I want a useful empty state with an obvious way to record my next period, so that the app is not a dead end.
14. As a user with too little history, I want no personalized forecast shown, so that I am not misled by invented dates.
15. As a user, I want Today to answer "Where am I with my period?" with one clear logging action, so that the most common task is one tap away.
16. As a user whose period has started and whose last day is not yet recorded, I want Today to show when it started and offer to add the last day, without implying I am still bleeding, so that unknown stays unknown.
17. As a user with an eligible estimate, I want a headline like "Your period may start December 24 to 28", so that I can prepare with honest uncertainty.
18. As a user whose possible-start window passed without a new entry, I want the past estimate kept and an optional "Has your period started?" check-in with Log period and Not yet, so that the estimate is not silently rolled forward.
19. As a user who answers Not yet, I want that answer to change nothing in my records or forecasts, so that a passing check-in does not become a fake observation.
20. As a user, I want fertility and phase information available as secondary detail on Today, so that it does not compete with period status.
21. As a user with predictions paused or contraception context set, I want Today to say estimates are paused while logging stays available, so that I understand why no forecast appears.
22. As a user with an unavailable estimate, I want a concise reason, so that I know what would change it.

### Period history

23. As a user, I want to record a period start date (defaulting to today) and add the last bleeding day later, so that daily logging is not required.
24. As a user, I want period duration shown as the inclusive calendar span between start and end, so that December 1–5 is five days.
25. As a user, I want to edit or delete a period's start or end date, so that I can correct mistakes.
26. As a user, I want the app to reject an end date before the start date with a clear message, so that impossible periods are never stored.
27. As a user entering a period that would overlap another recorded period, I want to be shown the conflict and offered to correct either period, so that intervals are never silently merged.
28. As a user whose bleeding paused and returned, I want to decide whether that is one period or two, so that no automatic cutoff splits my history.
29. As a user, I want to add past periods through Calendar at any time, so that history can grow when I remember it.
30. As a user, I want to mark a gap in my history as incomplete even if I cannot date the missing period, so that the gap is not counted as a long cycle.
31. As a user, I want an incomplete-gap marker kept correct when I edit or delete a neighboring period, so that markers never point at stale records.
32. As a user, I want to remove an incomplete-gap marker, so that I can correct an earlier choice.

### Daily observations

33. As a user, I want to record period flow for a day as No flow, Light, Medium or Heavy, with blank meaning unrecorded, so that explicit answers differ from omissions.
34. As a user, I want to record spotting separately from flow, including on a No flow day, so that very light bleeding does not change period boundaries.
34a. As a user, I want to answer spotting as Spotting noticed or No spotting noticed, or leave it unrecorded, with one tap and tap-again-to-clear, so that an explicit "none" differs from not answering without adding effort.
35. As a user, I want spotting before a recorded start not to move the start, so that my reported boundaries stay mine.
36. As a user, I want to tap cramps/pain, headache, bloating or breast tenderness to record presence, and optionally add Mild, Moderate or Severe, so that I do not have to rate everything.
37. As a user who records a symptom without intensity, I want it stored as present with intensity unspecified, not Mild, so that nothing is implied.
38. As a user, I want to select any of Happy, Calm, Neutral, Irritable, Anxious, Sad for a day, so that mixed moods are possible and Neutral is an explicit answer.
39. As a user, I want to record energy as Low, Usual or High relative to my typical energy, so that I can note it without inference from other entries.
40. As a user, I want to select discharge textures Sticky, Creamy, Watery and Stretchy/egg-white-like in combination, so that I can describe what I noticed.
41. As a user, I want None noticed and Not sure to each stand alone and clear other discharge choices, so that exclusive answers stay consistent.
42. As a user, I want optional observations never to change forecast dates, confirm ovulation or suggest a diagnosis, so that logging stays descriptive.
43. As a user, I want selections to autosave with feedback that reflects whether the save actually succeeded, so that I can trust "Saved".
44. As a user, I want an easy undo for my last change, so that a mis-tap is harmless.
45. As a user, I want a failed save to keep my selection visible as unsaved with a retry, so that I do not lose input or believe it was saved.
46. As a user editing a past day, I want the selected date always obvious, so that I never log on the wrong day.
47. As a user, I want to clear any observation back to unrecorded, so that I can undo a report entirely.

### Sexual activity (opt-in)

48. As a user, I want the sexual-activity section off until I enable it with a clearly named setting, and never asked about it in onboarding, so that the default experience stays focused on periods.
49. As a user with the section enabled, I want to log an encounter with only the date required (default today), so that logging is quick.
50. As a user, I want to log multiple encounters on one day, each with its own details, so that details are not mixed up.
51. As a user, I want to optionally label an encounter as solo or partnered, so that an encounter does not assume a partner or intercourse.
52. As a user, I want to optionally answer "Did you experience orgasm?" with Yes, No or Unsure, with blank meaning unrecorded, so that I can reflect neutrally.
53. As a user, I want to optionally select multiple reported protection methods or explicitly No method used, so that a condom plus ongoing contraception can both be noted.
54. As a user, I want no correctness, effectiveness or risk inference from methods I report, so that the app never judges or calculates pregnancy risk.
55. As a user, I want a discreet calendar marker on days with encounters and details only after opening the day, so that a glance at the calendar reveals as little as possible.
56. As a user, I want encounter details kept out of Today and notifications, so that intimate details are not prominent.
57. As a user, I want disabling the section to hide its tools and entries while keeping them, and to be told so, so that I do not mistake hiding for deletion.
58. As a user, I want re-enabling the section to restore access to the retained entries, so that history is not lost.
59. As a user, I want to delete an individual encounter, so that deletion is a separate, explicit action.
60. As a user, I want reporting the pill for an encounter never to change my ongoing contraception setting, so that encounter reports stay reports.

### Context and prediction control

61. As a user, I want to set my ongoing hormonal contraception status explicitly in Settings, so that it is never inferred.
62. As a user with ongoing hormonal contraception set, I want all natural-cycle estimates (period, ovulation, fertile window, phase) and their reminders paused while logging continues, so that the app does not apply a natural-cycle model to me.
63. As a user, I want to pause all estimates and related reminders without giving a reason or deleting anything, so that I control what I see.
64. As a user resuming estimates or stopping contraception, I want estimates to return only when current data meet the eligibility rules, never by reusing a stale forecast, so that resumed estimates are honest.

### Estimates

65. As a user, I want estimates to look different from recorded entries by more than color, so that I can always tell reports from guesses.
66. As a user with variable cycles, I want to keep full logging and history, and see wider or withheld estimates according to evidence rather than a blanket rejection, so that I am not excluded or misled.
67. As a user, I want an estimated ovulation date and fertile-window estimate shown only when their own evidence rules are met, labeled as estimates, so that I never read them as confirmed ovulation.
68. As a user, I want no fertile-window presentation to imply safe days, contraceptive effectiveness or pregnancy likelihood, so that the feature is never used as contraception.
69. As a user, I want an estimated cycle phase that acknowledges estimated timing without predicting my mood, energy or productivity, so that the app does not tell me how I feel.
70. As a user, I want corrections to my history, incomplete-gap markers, context changes, pause/resume and restore to update or invalidate affected estimates and reminders, so that stale estimates never linger.
71. As a user, I want a recorded new period start to close the previous estimate, so that the past estimate does not stay active.

### Calendar and Insights

72. As a user, I want Calendar to show recorded periods, spotting, observation presence, estimates, incomplete gaps and (if enabled) encounter markers with distinct non-color cues, so that the month is readable at a glance.
73. As a user, I want to open any day to see and edit its entries, so that corrections are easy.
74. As a user, I want Insights to list my period history, recorded start-to-start intervals, known period durations and my symptoms alongside dates, so that I can remember my patterns.
74a. As a user with enough eligible history, I want an average, range and count of my recorded cycle lengths and known period durations, labeled as summaries of recorded history, so that I can recall what is typical for me without mistaking it for a prediction.
74b. As a user, I want to see how many days I logged each symptom, so that I can review my records without the app claiming a pattern.
75. As a user, I want intervals that span an incomplete gap and periods with unknown ends shown as incomplete rather than counted, so that summaries are not distorted.
76. As a user with sparse logs, I want no confident claims about causes or recurring patterns, so that Insights stays descriptive.

### Reminders

77. As a user, I want reminders off until I enable them through an intentional action, with the permission prompt only then, so that allowlisting is not treated as consent.
78. As a user, I want install guidance if notifications require the Home Screen app, so that I can enable them.
79. As a user, I want to choose period reminders, phase reminders or both, and a local delivery time, so that reminders fit my day.
80. As a user, I want generic reminder text by default and detailed text only if I separately opt in, so that my lock screen stays discreet.
81. As a user, I want phase reminders to be occasional, never daily, and supportive without prescribing feelings, so that they are welcome.
82. As a user, I want reminders only when an eligible current estimate exists, and none while paused, unavailable or signed out, so that reminders never rest on invented dates.
83. As a user, I want reminders to follow my current local time after the app updates the server when I travel, while my recorded dates never change, so that both stay correct.
84. As a user, I want pending reminder updates shown when I change things offline, so that I know the server has not caught up.
85. As a user enabling reminders on a new phone, I want to confirm a handover after which only the new phone receives reminders, so that I do not get duplicates.
86. As a user, I want handover to neither transfer nor erase history on either phone, so that I understand recovery still needs a backup.
87. As a user, I want to see when reminder scheduling is exhausted or stale because I have not opened the app, so that silence is explained.
88. As a user, I want tapping a notification to open the app normally, still requiring sign-in if I am signed out, so that a notification is never a back door.
89. As a user, I want reminders to stop if permission is revoked or the destination becomes invalid, with that state visible, so that I can fix it.

### Backup and restore

90. As a user, I want to export a complete backup, including hidden sexual entries, encrypted with a separate password I choose, and be told what it contains, so that I can recover on another phone.
91. As a user, I want to be told the backup password cannot be recovered and that saved files are my responsibility, so that I choose carefully.
92. As a user restoring, I want to sign in online with the same approved email that created the backup and enter its password, so that only I can restore it.
93. As a user restoring, I want a preview of the backup date and summary, a warning if it replaces newer local history, an offer to export current history first, and an explicit confirmation, so that replacement is deliberate.
94. As a user, I want restore to replace and never merge, so that histories are not mixed.
95. As a user, I want a wrong password, corrupt file, different owner, unsupported version, full storage or interruption to leave my current history intact, so that a failed restore never costs data.
96. As a user, I want restored dates to be exactly the dates I recorded, regardless of the timezones of export and restore, so that history is portable.
97. As a user, I want restore to rebuild estimates and reminder schedules rather than import old ones, so that nothing stale returns.

### Deletion

98. As a user, I want a Delete tracking data action that erases local history and server reminder records while keeping my approved access, so that I can start fresh.
99. As a user deleting offline, I want local erasure immediately, a visible pending remote deletion and confirmation only after the server acknowledges it, and to be told reminders may arrive until then, so that the status is honest.
100. As a user, I want to be told that deletion does not erase backup files I saved elsewhere, so that I know what remains.

### App lifecycle

101. As a user, I want the installed app to cold start offline with all routes and logging available, so that it behaves like a native app.
102. As a user, I want to be told when offline readiness is complete, so that I trust it before going offline.
103. As a user, I want updates offered as a prompt that never interrupts active work or reloads unexpectedly, so that I never lose an edit.
104. As a user, I want a backup offered before an update that upgrades stored data, so that I can recover if something goes wrong.
105. As a user, I want a failed data upgrade to leave my previous data intact with a recovery path, so that an update never wipes history.
106. As a user, I want clear, non-sensitive messages when storage is full or unavailable, so that I know what to do.
107. As a user whose browser storage was evicted, I want to be offered restore or a clear new-history start, so that loss is not hidden.

### Accessibility and presentation

108. As a screen-reader user, I want every control, state and save result to expose a meaningful accessible name, role and state, with save results announced, including calendar day reading and selection, so that I can use the app fully.
109. As an external-keyboard user, I want visible focus, logical order and correct dialog focus return without traps, so that I can navigate.
110. As a user with reduced motion enabled, I want motion reduced without losing meaning, so that the app is comfortable.
111. *Removed by product-owner decision (2026-12-20): 200% text-scaling validation is not an MVP requirement. The number is kept so story references stay stable.*
112. As a user, I want touch targets of at least 44 by 44 CSS pixels for primary controls, so that tapping is reliable.
113. As a user, I want natural, polished copy without filler, so that the app is easy to understand.

### Operator, privacy and engineering

114. As an approved user, I want no operator feature, endpoint or account that can read my health history, so that my history stays mine.
115. As an approved user, I want no health information in logs, error reports, analytics or tracking, so that failures never leak my data.
116. As the deployment administrator, I want restricted, MFA-protected, audited access to server metadata and releases, so that the trusted publishing capability is protected.
117. As the deployment administrator, I want only safe aggregate operational signals and alerts, so that I can operate the service without seeing user data.
118. As an engineer or agent, I want a single verification entry point that CI also runs, so that gates are enforced identically.
119. As an engineer or agent, I want gates that demonstrably fail on representative violations and cannot be weakened silently, so that quality is enforced.
120. As an engineer or agent, I want each validation gate's evidence recorded, so that release decisions rest on evidence, not confidence.

## Implementation Decisions

### Technical vocabulary (not domain glossary terms)

These implementation terms appear in contracts below. They are not health-domain concepts; propose glossary additions through domain-modeling only if they leak into product language.

- **Account ID**: server-issued opaque identifier for an approved email; the local owner key.
- **Offline-access marker**: persistent, account-specific local flag allowing the account's local history to open without network; not a credential.
- **Signed-out fence**: durable local state that forbids all reads, writes and display for an account until a new explicit online sign-in completes.
- **Data revision**: monotonic counter on an account's local dataset, advanced by every committed command.
- **Dataset generation**: counter advanced by restore and Delete tracking data; invalidates everything derived from the previous dataset.
- **Planning episode**: the interval governed by the current forecast snapshot, from its computation until a recorded next period start, invalidation, pause or context change closes it.
- **Forecast snapshot**: the persisted current planning result (per output), with its input data revision and policy version.
- **Reminder intent**: the latest locally desired reminder state and whether it is pending upload.
- **Reminder instruction**: one server-held upcoming delivery item.
- **Device epoch**: server counter for the account's active reminder device, advanced on confirmed handover.
- **Schedule revision**: monotonic version of the full instruction list for a device epoch.
- **Cleanup capability**: narrow secret authorizing only pause/delete/revoke for one account and device epoch.

### Modules and dependency direction

Follow the [architecture's proposed workspace layout and import rules](../architecture/README.md#repository-and-dependency-direction). Deep modules with small interfaces:

| Module | Responsibility | Interface (behavioral) |
| --- | --- | --- |
| Domain | Calendar dates, record validation, descriptive summaries, prediction evaluation, reminder planning (pure) | Value constructors/validators, summary functions, `evaluate predictions`, `plan reminders`; explicit inputs only, no ambient clock |
| Local store | Account databases, migrations, commands, projections, control database | Commands (below), reactive projections per screen, open/close account, sign-out fence |
| Backup | Envelope encode/decode, encryption, import validation/migration, preview | `export(password) -> file`, `inspect(file, password, identity) -> preview`, `replace(preview) -> result` through local commands |
| Access | Sign-in, session status, offline-access state, sign-out, account switch | Access state machine (below) |
| Reminder coordinator | Turns current forecasts and preferences into instructions, reconciles with the server, FCM adapter, pending cleanup | `reconcile()`, registration/handover, status projection |
| PWA worker | Precache, navigation fallback, update coordination, push display, notification click | Messages to/from the page; no health data |
| Feature views | Today, Calendar, Insights, logging, Settings, onboarding | Compose projections and commands only; never write tables |
| API Worker | Auth/session, eligibility, reminder lifecycle, D1, Cron scheduler, FCM HTTP v1 transport, safe metrics, expiry | HTTP operations and Cron handler (below) |
| Contracts | Versioned, small server-control schemas shared by web and API | Request/response schemas only; never health records |

Dependency rules (enforced by lint import restrictions): domain imports no React, Dexie, browser, network, transport schema or SDK; API imports contracts only, never domain, local or backup; feature views call local command/query interfaces only; only the reminder coordinator may send instructions; the Worker bundle contains no health-domain code, which `pnpm bundle:check` enforces on the built Worker from the bundler's metadata, so a transitive or re-exported import is caught too. No generic repository, DI framework, global state store or pluggable storage abstraction.

### Calendar-date contract

- Health dates are validated fixed-width Gregorian `YYYY-MM-DD` values (`CalendarDate`). Impossible dates are rejected at every boundary (command, import, migration). Lexical order is used only after validation.
- Arithmetic (add, compare, inclusive span) uses a small Temporal.PlainDate-based interface, with a pinned polyfill if the supported matrix needs one. No `Date` parsing of date strings, no elapsed-millisecond arithmetic, no timezone conversion of health dates.
- "Today" for a new entry is the device-local calendar date at creation. Later timezone changes never reassign it. Only an explicit user correction changes an assigned date.
- Save/audit instants are separate UTC metadata and never redefine a record's date.
- Reminder clock handling (ZonedDateTime, IANA zones) is a separate module and never touches health dates.

### Domain records and invariants

Each record has an opaque random ID and an integer revision unless stated.

**Period**
- Fields: start date (required), end date (optional; the period end date, the last bleeding day, inclusive).
- Invariants: end ≥ start. Unknown end is unknown: not ongoing, not a typical end. Period duration = inclusive calendar span when both are known. Flow and spotting entries never move boundaries. No automatic splitting, merging or inferred missing periods. A later period never establishes an earlier period's end.
- Overlap **(approved spec choice)**: two periods overlap if their known date spans intersect, or if a period's start falls on or after another period's start and on or before that period's known end. A period with unknown end does not extend past its start for overlap purposes, but any period starting after it requires that, if its end is later recorded, the end precedes the next period's start. Two periods may not share a start date. A create/edit that would violate this returns a conflict result naming the conflicting period(s); the UI shows both and offers to edit either. Nothing is merged or adjusted automatically.

**Daily observation** (one per calendar date, all fields optional; absent field = unknown)
- Flow: one of No flow, Light, Medium, Heavy.
- Spotting: one of Spotting noticed or No spotting noticed, or absent (not recorded). [Approved in specification review](../discovery/period-tracker.md#specification-review-refinements). Independent of flow: any flow value, including No flow, may coexist with either answer. Neither answer changes period boundaries. Interaction: a single two-option control (tap to choose, tap the selected option again to clear), no extra step.
- Symptoms: for each of Cramps/pain, Headache, Bloating, Breast tenderness, either absent or present with intensity Mild, Moderate, Severe or unspecified.
- Mood: non-empty set from Happy, Calm, Neutral, Irritable, Anxious, Sad, or absent. Neutral is an explicit value.
- Energy: one of Low, Usual, High, or absent.
- Discharge: non-empty set from Sticky, Creamy, Watery, Stretchy/egg-white-like; or exactly {None noticed}; or exactly {Not sure}; or absent. Selecting an exclusive option in the UI clears the others; commands and imports reject mixed sets.
- A daily observation whose fields are all absent is deleted rather than stored empty.

**Encounter** (sexual encounter)
- Fields: date (required), activity label (optional; **(approved spec choice)** Solo or Partnered), own orgasm (optional; Yes, No, Unsure), reported protection methods (optional; non-empty set of methods, or exactly {No method used}).
- Reported protection method vocabulary **(approved spec choice; verified against sources, see below; schema-versioned so it can change by migration)**, presented in groups whose headings describe kind only (never effectiveness or STI protection):
  - Barrier: Condom, Internal condom, Dental dam, Diaphragm or cap
  - Hormonal: Contraceptive pill, Patch, Vaginal ring, Injection, Implant, Hormonal IUD
  - Non-hormonal: Copper IUD, Sterilization (self or partner), Fertility awareness method, Withdrawal
  - After sex: Emergency contraception
  - Other
  - "No method used": exclusive with every other choice. Blank (omitted) is not recorded and is distinct from No method used.
  - Presentation **(approved spec choice, U1 2026-12-22)**: the five groups in this order with these headings and labels, then No method used set apart after them under "Or".
- Vocabulary verification: the list covers every method category on the [NHS methods index](https://www.nhs.uk/contraception/methods-of-contraception/) (combined and progestogen-only pills are one user-facing "Contraceptive pill"; female sterilisation and vasectomy are one "Sterilization (self or partner)") and the [CDC method overview](https://www.cdc.gov/contraception/about/index.html) (sponge, spermicide and lactational amenorrhea fall under Other). Dental dam is added for barrier use during oral sex per [CDC](https://www.cdc.gov/condom-use/resources/dental-dam.html), so non-penetrative and same-sex encounters are covered. Labels use plain names rather than clinical terms ("Condom", not "External male condom"). Both sources describe only condoms as STI protection and most methods as not protecting against STIs; the UI therefore shows no per-method protection, effectiveness or risk annotation. PrEP and STI testing are not glossary "reported protection methods" (contraception or barrier) and are not listed.
- Invariants: multiple encounters per date, each independent; no daily aggregate replaces them. No inference of correct use, effectiveness or risk. Methods never change ongoing contraception context.

**Incomplete history gap**
- Anchored between two consecutive recorded periods, or between a recorded period and an open boundary (before the earliest or after the latest recorded period). No dates for the missing period are stored or required.
- At most one gap per anchor interval. Editing or deleting an anchoring period updates or removes affected gaps in the same transaction; if the change would make a gap's anchors non-consecutive (for example, inserting a period inside the gap), the command returns a resolution-required result and the UI asks whether the gap still applies on either side. **(approved spec choice, U1 2026-12-22)** The UI asks once per side (Still incomplete or Complete) and keeps Save disabled until both sides are answered; Cancel saves nothing.
- An interval between consecutive recorded starts that contains a gap is never a cycle length.

**Settings and context**
- Ongoing hormonal contraception: Using / Not using / not set, plus the local date the setting last changed away from "Using" (absent if it never was "Using"). Only "Using" pauses natural-cycle outputs. Whether an output's eligibility additionally requires the context to be explicitly set is a P1 decision per output; the possible-start window does not require it, and the estimated ovulation date, fertile-window estimate and estimated cycle phase require an explicit "Not using".
- Manual prediction pause: on/off; no reason captured.
- Sexual-activity section: enabled/disabled (presentation only; records retained).
- Reminder preferences: period reminders on/off, phase reminders on/off, local time, detailed text opt-in, period lead time (below). Stored locally only.

**Cycle length and descriptive intervals**
- Cycle length = calendar days from one period start to the next consecutive recorded start, when no incomplete-gap marker lies between them. These are "recorded start-to-start intervals" in Insights. Whether a given interval is usable as prediction input (for example, robustness to unmarked missing periods) is decided by P1, not by this definition; the possible-start window's rule is in its [policy](#possible-start-window-policy-p1).

**Insights summary eligibility** (descriptive history only; never prediction input, never shown on Today or in reminders)
- Eligible cycle-length values: every cycle length as defined above. Excluded and shown as incomplete: intervals containing an incomplete-gap marker, the open interval after the latest start, and the open interval before the earliest start when an open-boundary gap exists.
- Eligible period-duration values: every period with both start and end known. Excluded and shown as incomplete: periods with unknown end.
- No other record is silently dropped: no outlier trimming, no smoothing, no weighting. Range always shows the full spread of eligible values.
- Average: arithmetic mean of eligible values, displayed rounded to the nearest whole day, always with its eligible count and range, and labeled as a summary of recorded history (for example "29 days on average" with "Average of 6 recorded cycles, from 26 to 33 days"; illustrative copy). **(approved spec choice, U1 2026-12-22)** Shown only when at least 3 eligible values exist; below that, show the individual values and count only, with a line such as "An average appears after 3 cycles" (illustrative). This minimum is a descriptive display rule, not a clinical, prediction or eligibility threshold, and does not constrain P1.
- Excluded values are counted and visible ("2 intervals not included: incomplete history"), never hidden.
- Symptom summaries: count of days each symptom was recorded present, and the dates; days without a record are not counted as absence. No average, rate, intensity score, correlation or causal statement.
- Historical intervals carry no per-interval contraception context; summaries describe recorded dates only and make no applicability claim.

### Local commands and their contracts

All health mutations go through commands. Each command: validates input with a boundary schema; checks the active account and the signed-out fence inside the transaction (the fence copy in the account's `meta` record, per the [architecture](../architecture/README.md#local-persistence-and-durability)); reads and writes every affected store in one read-write transaction, including data revision increment and the reminder-dirty marker; uses expected revisions on edits; never awaits network or crypto inside the transaction. Results are discriminated: `committed` (with new revision), `invalid` (field-level reasons), `conflict` (stale revision or overlapping period), `resolution-required` (gap anchoring), `fenced` (signed out or account changed), `storage-failed` (quota/unavailable/interrupted, with a safe code).

| Command | Notes |
| --- | --- |
| Record period start | Date defaults to today; overlap check |
| Set/clear period end | Inclusive; end ≥ start; overlap check |
| Correct period dates | Expected revision; gap re-anchoring |
| Delete period | Gap re-anchoring; invalidates forecasts |
| Set/clear daily observation field | Per-field set/clear on a date; deletes empty records |
| Add/edit/delete encounter | Only when section enabled; delete is explicit |
| Mark/remove incomplete gap | Anchor validation |
| Set contraception context / prediction pause | Invalidates forecasts and reminder intent |
| Set sexual-activity visibility | Presentation only; explains retention |
| Set reminder preferences | Marks reminder intent pending |
| Undo last change | Validated inverse command with expected revision |
| Answer check-in | Not a health observation (below) |
| Replace dataset from backup | Restore contract |
| Delete tracking data | Deletion contract |

Autosave and undo:
- The UI shows pending until `committed`, then saved. On failure it keeps the draft visible as unsaved with retry; it never shows saved for an uncommitted change.
- Writes to the same entity are serialized; a late completion cannot overwrite a newer choice (revision check).
- **(approved spec choice)** Undo covers the most recent committed change in the current logging view, remains available until the next change, leaving the view, sign-out or account switch, and fails with `conflict` if the entity changed since. No indefinite undo history.

Forecast publication: forecasts are computed from a consistent snapshot read and published only if the data revision still matches; otherwise recompute.

### Prediction contract

Interface: `evaluate(periodHistory, gaps, context, referenceDate, policy) -> results`. The input type admits only period records, incomplete gaps, contraception context, pause state and the prior forecast snapshot needed for passed-window behavior. Daily observations and encounters cannot be passed; this is enforced by the type and by a noninterference property test.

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
- A policy is versioned. Until an output's P1 gate passes, its policy returns `unavailable: output not enabled`. **(product decision 2026-12-21)** With no usable recorded cycle length, the possible-start window starts from a 28-day cycle; dependent outputs follow from it. No other default, ovulation offset, minimum-history number, variability limit or window width is defined in this spec; each P1 policy supplies them with a cited source.
- Passed window: when the reference date is after the snapshot's window end and no new start was recorded, the result keeps the past window (marked passed) and the check-in is offered. Daily advancement never rolls the window forward. Whether and when a new window is computed after a passed window is a P1 decision; the possible-start window's rule is in its [policy](#possible-start-window-policy-p1).
- A recorded period start after the snapshot's reference date closes the planning episode; the next evaluation starts a new one.
- Invalidation triggers: any period/gap correction, context or pause change, restore, policy version change. Invalidation discards the snapshot and marks reminder intent pending.
- Estimates never become observations, are never stored in observation stores and never leave the device except as approved reminder instructions.
- No remote model call, training telemetry or ML infrastructure.

Check-in **(approved spec choice)**: "Log period" opens period start entry. "Not yet" stores the answer and its local date in the forecast snapshot (not as an observation), hides the check-in for the rest of that calendar day, and changes no estimate. The check-in is offered again on later days while the planning episode remains passed and open. The check-in never triggers a push notification.

#### Possible-start window policy (P1)

Policy `possible-start-calendar`, version 1. A calendar estimate, not a validated forecast: Bloom claims no measured accuracy. Until gate P1 passes for this output (this policy, product-owner approval on #29 and the #47 regression suite), it returns `unavailable: output not enabled`.

Sources:
- [S1] NHS, [Periods](https://www.nhs.uk/conditions/periods/): periods come "around every 28 days" for most women, and commonly every 21 to 35 days.
- [S2] Li K, Urteaga I, Shea A, Vitzthum VJ, Wiggins CH, Elhadad N. [A predictive model for next cycle start date that accounts for adherence in menstrual self-tracking](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275/). J Am Med Inform Assoc 2022;29(1):3-11. Its mean baseline predicts the next cycle as the average of the user's previously observed cycle lengths; it also shows that an untracked period inflates an observed cycle length (27 + 35 days recorded as one 62-day cycle).
- [S3] Munro MG, Critchley HOD, Fraser IS; FIGO Menstrual Disorders Committee. [The two FIGO systems for normal and abnormal uterine bleeding symptoms and classification of causes of abnormal uterine bleeding in the reproductive years: 2018 revisions](https://obgyn.onlinelibrary.wiley.com/doi/10.1002/ijgo.12666). Int J Gynaecol Obstet 2018;143(3):393-408, as summarized in Jain V, Munro MG, Critchley HOD, [Contemporary evaluation of women and girls with abnormal uterine bleeding: FIGO Systems 1 and 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC10952771/), Int J Gynaecol Obstet 2023;162(Suppl 2):29-42: normal cycle length 24 to 38 days; regular cycles vary between shortest and longest by up to 9 days (ages 18-25 and 42-45) or 7 days (26-41); norms are not well defined below 18 or after 45; all metrics use the previous 6 months.
- [S4] Balen AH, Tamblyn J, Skorupskaite K, Munro MG. [A comprehensive review of the new FIGO classification of ovulatory disorders](https://academic.oup.com/humupd/article/30/3/355/7615073). Hum Reprod Update 2024;30(3):355-382: the normal variation in cycle length "can be alternatively expressed as 24-38 ± 4 days".
- [S5] NHS, [Irregular periods](https://www.nhs.uk/symptoms/irregular-periods/): hormonal contraception can change bleeding patterns.

Inputs: recorded period start dates, incomplete history gaps, the contraception setting with the date it last left "Using", manual pause and the reference date. Period end dates, known or unknown, are not used and are never imputed: cycle length runs start to start ([S1], [S3]).

Evaluation, in order:
1. Manual pause or contraception "Using": `paused` (Prediction contract rules).
2. No recorded period: `unavailable: insufficient history`.
3. An open-boundary incomplete gap after the latest recorded period: `unavailable: incomplete history`. The latest recorded start may not be the most recent one, so nothing can be anchored on it.
4. The contraception setting left "Using" on date D and no period start is recorded on or after D: `unavailable: awaiting period after contraception`. Bleeding under hormonal contraception may not reflect a natural cycle ([S5]), so the anchor and every usable interval must come from after D. This rule withholds; it adds no number.
5. Anchor A = the latest recorded period start.
6. Usable cycle lengths: every cycle length (consecutive recorded starts with no incomplete gap between them) whose later start is on or after A minus 6 calendar months ([S3]'s 6-month basis), and whose earlier start is on or after D when D exists. No value is trimmed, smoothed or weighted, including very long intervals that may hide an unrecorded period ([S2]): they widen the window instead.
7. Centre cycle length C: with no usable cycle length, the 28-day starting cycle ([S1]); otherwise the arithmetic mean of the usable lengths ([S2]), rounded to the nearest whole day, halves up.
8. Window, in cycle-length days: from the smaller of the shortest usable length and C − 4, to the larger of the longest usable length and C + 4. The ±4-day minimum is FIGO's normal variation ([S4]), which is also within the 7-9 day shortest-to-longest spread FIGO calls regular ([S3]); Bloom does not record age, so no age band is chosen. A window day earlier than A + 1 becomes A + 1. With the starting cycle the window is A + 24 to A + 32.
9. Result: `available` with the window dates [A + low, A + high] inclusive, an uncertainty basis (starting cycle, or the usable count, mean, shortest and longest) and provenance (policy ID and version, input data revision, reference date).

Variability: irregular recorded cycles only widen this window; this output has no variability limit and never returns `unsupported variability`. The variability limit that withholds ovulation, fertile-window and phase estimates belongs to their own policies ([ovulation and fertile window](#ovulation-and-fertile-window-policies-p1); [phase](#estimated-cycle-phase-policy-p1)). Contraception "not set" is eligible.

Passed window: when the reference date is after the window end and no start after A is recorded, the result is the same window marked passed, with the check-in. No new window is computed until a new period start is recorded; that start becomes the new anchor. Because evaluation depends only on current data, re-evaluating after an invalidation gives the same passed window unless the data changed.

Corrections and invalidation: any period or gap create, edit or delete, contraception or pause change, restore, or policy version change re-evaluates from current data under the Prediction contract rules. Earlier windows are not kept or compared.

Resumption: after a manual pause ends, evaluation uses all current history. After contraception leaves "Using", step 4 and the D bound in step 6 apply until enough post-D history exists; the first post-D start uses the 28-day starting cycle.

Unavailable reasons for this output (closed set) and their copy:

| Reason | Copy |
| --- | --- |
| `output not enabled` | Period estimates aren't available yet. |
| `insufficient history` | Record a period to see when your next one may start. |
| `incomplete history` | Your history after your last recorded period is marked incomplete. Record your latest period to see an estimate. |
| `awaiting period after contraception` | Estimates return once you record a period after stopping hormonal contraception. |

Label and explanation: every available or passed window carries the visible label "Estimate" and a "How this is calculated" link. Copy (illustrative values):
- Available: "Your period may start December 24 to 28".
- Passed: "Your estimate was December 24 to 28", then "Has your period started?" with Log period and Not yet.
- Explanation, starting cycle: "Bloom doesn't have a full cycle from your history yet, so this assumes a 28-day cycle, a common length, counted from your last period start. The window runs 4 days either side, because even regular cycles vary. Once you've recorded two periods in a row, Bloom uses your own cycles instead. This is an estimate, not a tested forecast."
- Explanation, recorded cycles: "Based on your 5 recorded cycles from the past 6 months: average 29 days, shortest 27, longest 33. The window covers your shortest to longest cycle, and at least 4 days either side of the average, because even regular cycles vary. This is an estimate, not a tested forecast."

Known limitations: the sources define normal cycle variation and describe a baseline; none validates this window's coverage. FIGO norms are not well defined below 18 or after 45 ([S3]). Unrecorded periods inflate the mean and widen the window ([S2]); marking an incomplete gap removes that interval. Recent changes in cycle length take up to 6 months to leave the calculation.

#### Ovulation and fertile-window policies (P1)

Two outputs, each with its own policy, version and result: estimated ovulation date, policy `ovulation-calendar` version 1; fertile-window estimate, policy `fertile-window-calendar` version 1. Both are calendar estimates derived from the [possible-start window policy](#possible-start-window-policy-p1), not validated forecasts: Bloom claims no measured accuracy and never confirms ovulation. Until gate P1 passes for an output (its policy here, product-owner approval on #30 and the #48 regression suite), that output returns `unavailable: output not enabled`. Neither is enabled before the possible-start window.

Sources, in addition to [S1]-[S5] above:
- [S6] NHS, [Periods and fertility in the menstrual cycle](https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/): ovulation "in most women ... happens around 10 to 16 days before the next period"; "The time from the release of an egg to the start of a period is around 10 to 16 days"; the day-14 fertility estimate for a 28-day cycle "won't apply to women whose cycles are shorter or longer".
- [S7] Bull JR, Rowland SP, Berglund Scherwitzl E, Scherwitzl R, Gemzell Danielsson K, Harper J. [Real-world menstrual cycle characteristics of more than 600,000 menstrual cycles](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244/). NPJ Digit Med 2019;2:83: describes the conventional calendar model as assuming "ovulation 14 days before the next period"; measured mean luteal phase 12.4 days (95% CI 7-17); cycle length differences are "predominantly caused by follicular phase length differences".
- [S8] Wilcox AJ, Dunson D, Baird DD. [The timing of the "fertile window" in the menstrual cycle: day specific estimates from a prospective study](https://pmc.ncbi.nlm.nih.gov/articles/PMC27529/). BMJ 2000;321(7271):1259-1262: the fertile window "comprises the five days before ovulation and the day of ovulation itself"; its timing "can be highly unpredictable, even if their cycles are usually regular".
- [S9] NHS, [Combined pill](https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/what-is-it/): it works "by stopping the ovaries releasing an egg each month".
- [S10] NHS, [Natural family planning](https://www.nhs.uk/contraception/methods-of-contraception/natural-family-planning/): it "may not be suitable for you if ... you have irregular periods"; no fertility app is officially recommended by the NHS.

Inputs: the same as the possible-start window. Period end dates are not used. Daily observations and encounters cannot change either output.

Evaluation, in order, identical for both outputs up to step 6:
1. Manual pause or contraception "Using": `paused` (Prediction contract rules).
2. Possible-start steps 2-4 apply unchanged: `unavailable: insufficient history`, `unavailable: incomplete history` or `unavailable: awaiting period after contraception`, with the same conditions.
3. Contraception not set: `unavailable: unsupported context`. Only an explicit "Not using" is eligible. The combined pill stops the ovaries releasing an egg ([S9]), so an unanswered setting cannot be read as a natural ovulatory cycle. This rule withholds; it adds no number.
4. Anchor A, usable cycle lengths, centre C, and the window bounds low and high (in cycle-length days, after the A + 1 clamp) come from possible-start steps 5-8, whether or not that output is shown.
5. Variability limit: when there is at least one usable cycle length and either the longest minus the shortest is more than 9 days, or any usable length is under 24 or over 38 days: `unavailable: unsupported variability`. 24-38 days is FIGO's normal cycle frequency and 9 days its widest shortest-to-longest variation for regular cycles ([S3]); Bloom does not record age, so the widest band is used. Calendar estimates are not suitable with irregular periods ([S10]). The 28-day starting cycle passes this step. Within the limit, C is 24-38, low is at least 20 and high at most 42.
6. Estimated ovulation range, in cycle-length days: from low − 16 to high − 10. Ovulation happens 10 to 16 days before the next period ([S6]), and that next period may start anywhere from low to high, so every combination is covered. With the starting cycle: A + 8 to A + 22.

Then, per output:
- Estimated ovulation date: `available` with the date A + C − 14, the conventional calendar offset ([S7]) and NHS's day 14 of a 28-day cycle ([S6]); its uncertainty is the ovulation range [A + low − 16, A + high − 10] inclusive. With the starting cycle: A + 14, range A + 8 to A + 22.
- Fertile-window estimate: `available` with the window [A + low − 21, A + high − 10] inclusive: the 5 days before the earliest estimated ovulation date through the latest ([S8]), so it covers the fertile window of every date in the ovulation range. A day earlier than A becomes A; the window never reaches into the previous cycle. There is no narrower "central" window and no ranking of days. With the starting cycle: A + 3 to A + 22.

Each available result carries an uncertainty basis (starting cycle, or the usable count, mean, shortest and longest, plus the 10-16 day offset range) and provenance (policy ID and version, input data revision, reference date).

Passed: when the reference date is after an output's last date (the ovulation range end; the fertile window end) and no start after A is recorded, the result is the same value marked passed. Neither output has a check-in; the possible-start window's check-in covers the episode. No new value is computed until a new period start becomes the anchor.

Corrections, invalidation and resumption: as the possible-start window. A context change from not set to "Not using" re-evaluates; after "Using" ends, step 2's `awaiting period after contraception` applies, and the first post-D start uses the starting cycle.

Unavailable reasons for each output (closed set) and their copy:

| Reason | Estimated ovulation date | Fertile-window estimate |
| --- | --- | --- |
| `output not enabled` | Ovulation estimates aren't available yet. | Fertile-window estimates aren't available yet. |
| `insufficient history` | Record a period to see an ovulation estimate. | Record a period to see a fertile-window estimate. |
| `incomplete history` | Your history after your last recorded period is marked incomplete. Record your latest period to see an estimate. | (same) |
| `awaiting period after contraception` | Estimates return once you record a period after stopping hormonal contraception. | (same) |
| `unsupported context` | To see this estimate, choose whether you use hormonal contraception in Settings. | (same) |
| `unsupported variability` | Your recent cycles vary by more than 9 days, or include one shorter than 24 or longer than 38 days. A calendar estimate can't follow that, so Bloom doesn't show one. | (same) |

Label and explanation: every available or passed result carries the visible label "Estimate" and a "How this is calculated" link. Copy (illustrative values: anchor November 26; 5 recorded cycles, average 29, shortest 27, longest 33):
- Ovulation, available: "Estimated ovulation: around December 11", with "Could be December 5 to 19". Passed: "Estimated ovulation was around December 11".
- Fertile window, available: "Fertile-window estimate: November 30 to December 19". Passed: "Fertile-window estimate was November 30 to December 19".
- Ovulation explanation, starting cycle: "Bloom doesn't have a full cycle from your history yet, so this assumes a 28-day cycle, a common length. Ovulation usually happens 10 to 16 days before a period starts; Bloom counts 14 days back from when your next period may start. The range covers 10 to 16 days back from the whole period window. This is a calendar estimate: it can't tell you whether or when you ovulate."
- Ovulation explanation, recorded cycles: "Based on your 5 recorded cycles from the past 6 months: average 29 days, shortest 27, longest 33. Ovulation usually happens 10 to 16 days before a period starts; Bloom counts 14 days back from your average. The range covers 10 to 16 days back from your shortest to longest cycle. This is a calendar estimate: it can't tell you whether or when you ovulate."
- Fertile-window explanation (both cases, with the ovulation basis sentence first): "The fertile window is the 5 days before ovulation and the day of ovulation. This estimate runs from 5 days before the earliest estimated ovulation date to the latest. Ovulation timing varies, even in regular cycles, so don't use this estimate to prevent pregnancy."

Forbidden in all copy: safe or unsafe days, effectiveness, chance, likelihood, risk or probability of pregnancy, "confirmed", "expected", accuracy claims, and any day ranking inside the window.

Known limitations: the offset is the conventional model; measured luteal phases average 12.4 days and range wider than 10-16 ([S7]), so the true ovulation day can fall outside the range. Fertile-window timing is unpredictable even in regular cycles ([S8]). The ovulation range is wide by design and is not a fertility test. FIGO norms are not well defined below 18 or after 45 ([S3]). Contraception methods other than the combined pill are not distinguished: "Using" pauses every method.

#### Estimated cycle phase policy (P1)

Policy `phase-calendar`, version 1. A calendar estimate derived from the [ovulation and fertile-window policies](#ovulation-and-fertile-window-policies-p1), not a validated forecast: Bloom claims no measured accuracy, never measures hormones and never confirms which phase the user is in. Until gate P1 passes for this output (this policy, product-owner approval on #31 and the #49 regression suite), it returns `unavailable: output not enabled`. It is not enabled before the possible-start window.

Sources, in addition to [S1]-[S10] above:
- [S7] (above) defines the phases this policy uses: "The follicular phase was defined as the first day of recorded menstruation to the EDO" (estimated day of ovulation), and "Luteal phase length was defined as the day after the EDO to the day before the next day of recorded menstruation". It measured a mean follicular phase of 16.9 days (95% CI 10-30) and a mean luteal phase of 12.4 days (95% CI 7-17).
- [S11] NICHD, [About menstruation](https://www.nichd.nih.gov/health/topics/factsheets/menstruation): "The first day of bleeding is considered the first day of the menstrual cycle"; "Ovulation can occur anywhere between 10 and 21 days after the first day of a woman's menstrual cycle."

Phases: exactly two, follicular and luteal, separated by the estimated ovulation date ([S7]). Menstrual bleeding starts the cycle ([S11]) and falls inside the follicular phase; it is a recorded observation, not a separate estimated phase. There is no four-phase model, no "ovulation phase" and no premenstrual phase.

Inputs: the same as the possible-start window. Period end dates are not used. Daily observations and encounters cannot change this output.

Evaluation, in order:
1. Manual pause or contraception "Using": `paused` (Prediction contract rules).
2. Possible-start steps 2-4 apply unchanged: `unavailable: insufficient history`, `unavailable: incomplete history` or `unavailable: awaiting period after contraception`, with the same conditions.
3. Contraception not set: `unavailable: unsupported context`, as ovulation step 3. The combined pill stops the ovaries releasing an egg ([S9]), so an unanswered setting cannot be read as a cycle with ovulation and a luteal phase. This rule withholds; it adds no number.
4. Anchor A, usable cycle lengths, centre C, and low and high come from possible-start steps 5-8, whether or not that output is shown.
5. Variability limit: ovulation step 5 applies unchanged (`unavailable: unsupported variability`).
6. Estimated ovulation date O = A + C − 14 and its range [A + low − 16, A + high − 10], from the ovulation policy, whether or not that output is shown.
7. Estimated luteal start L = O + 1 = A + C − 13 ([S7]: the luteal phase starts the day after ovulation). Its uncertainty range is the day after every date in the ovulation range: [A + low − 15, A + high − 9] inclusive. With the starting cycle: O = A + 14, L = A + 15, range A + 9 to A + 23.
8. Phase on the reference date R:
   - A ≤ R ≤ O: `available`, estimated phase follicular, from A through O.
   - O < R ≤ A + high: `available`, estimated phase luteal, from L until the next recorded period start.
   - R > A + high and no start after A is recorded: the luteal result marked passed.

Each available result carries the phase, its start date, the estimated luteal start L with its range, an uncertainty basis (starting cycle, or the usable count, mean, shortest and longest, plus the 10-16 day offset range) and provenance (policy ID and version, input data revision, reference date). Within the variability limit, L is always before the possible-start window's first day.

Reminder-eligible transition events (closed set): one, the estimated luteal start, due on L. It is eligible only while this output is `available`, not passed, and L is on or after the reference date (the planner drops a due time already past); it carries the template parameter phase name "luteal" and nothing else. The follicular phase starts on a recorded period start, an observation, so it has no estimated event; the period reminder covers its approach. [Reminder planning](#reminder-planning-client) bounds, same-date merging and the consecutive-day rule apply.

Passed: from A + high + 1 with no start after A, the result is the luteal phase marked passed, with no reminder event. It has no check-in; the possible-start window's check-in covers the episode. No new phase is computed until a new period start becomes the anchor. A new start on any date (even before L) closes the episode and starts a new follicular phase from that start.

Corrections, invalidation and resumption: as the ovulation policy. A correction that moves O moves the phase boundary and the reminder event; earlier phase results are not kept or compared.

Unavailable reasons for this output (closed set) and their copy:

| Reason | Copy |
| --- | --- |
| `output not enabled` | Cycle phase estimates aren't available yet. |
| `insufficient history` | Record a period to see an estimated cycle phase. |
| `incomplete history` | Your history after your last recorded period is marked incomplete. Record your latest period to see an estimate. |
| `awaiting period after contraception` | Estimates return once you record a period after stopping hormonal contraception. |
| `unsupported context` | To see this estimate, choose whether you use hormonal contraception in Settings. |
| `unsupported variability` | Your recent cycles vary by more than 9 days, or include one shorter than 24 or longer than 38 days. A calendar estimate can't follow that, so Bloom doesn't show one. |

Label and explanation: every available or passed result carries the visible label "Estimate" and a "How this is calculated" link. Copy (illustrative values: anchor November 26; 5 recorded cycles, average 29, shortest 27, longest 33; O December 11, L December 12, range December 6-20):
- Follicular, available: "Estimated phase: follicular", with "Your luteal phase may start around December 12".
- Luteal, available: "Estimated phase: luteal", with "Since around December 12".
- Passed: "Estimated phase: luteal", with "Your period window has passed. This estimate updates when you record a period."
- Explanation, starting cycle: "Bloom doesn't have a full cycle from your history yet, so this assumes a 28-day cycle, a common length. The follicular phase runs from the first day of your period through ovulation; the luteal phase runs from the day after ovulation until your next period. Bloom uses its ovulation estimate, 14 days before your next period may start, so the change could come anywhere from December 5 to December 19. This is a calendar estimate: it doesn't measure your hormones and can't tell you how you'll feel." (With the starting cycle from November 26.)
- Explanation, recorded cycles: "Based on your 5 recorded cycles from the past 6 months: average 29 days, shortest 27, longest 33. The follicular phase runs from the first day of your period through ovulation; the luteal phase runs from the day after ovulation until your next period. Bloom uses its ovulation estimate, 14 days before your next period may start, so the change could come anywhere from December 6 to December 20. This is a calendar estimate: it doesn't measure your hormones and can't tell you how you'll feel."
- Phase reminder, detailed text (illustrative): "You may be entering your luteal phase, by estimate. Take things at your own pace." Generic text names no phase.

Forbidden in all copy, including reminders: any prediction or prescription of mood, energy, productivity, sociability, creativity, appetite or capability; fertility, ovulation or pregnancy in reminders; "confirmed", "expected" and accuracy claims; PMS or other diagnoses.

Known limitations: the 14-day offset is the conventional model; measured luteal phases average 12.4 days with a 95% CI of 7-17 ([S7]), so the true transition can fall outside the range. Most cycle-length variation is in the follicular phase ([S7]), and ovulation can come anywhere from day 10 to 21 ([S11]). A cycle may have no ovulation, which a period calendar cannot detect. FIGO norms are not well defined below 18 or after 45 ([S3]). Contraception methods other than the combined pill are not distinguished: "Using" pauses every method.

### Presentation contracts

Navigation: bottom navigation Today, Calendar, Insights; Settings via a separate button; nested logging views. No sensitive data in route parameters, query strings, notification URLs or document titles; selected calendar date is local UI state.

Today states (each must be demonstrable in U1 review):
1. No history: empty state with Record period action.
2. Period recorded, end unknown: start date and Add last day action; no ongoing-bleeding assertion and no "day N of your period" wording.
3. Possible-start window available: headline in the form "Your period may start December 24 to 28" (illustrative copy).
4. Window passed: past estimate retained and labeled, plus check-in.
5. Paused: estimates paused (manual or contraception), logging available, how to resume.
6. Unavailable: concise reason.
7. Secondary: ovulation/fertile/phase result in its own state; never the focal point; no encounter details.

Calendar: month view; day cells distinguish recorded period days (by period span), Spotting noticed (No spotting noticed shows no spotting marker but counts as observation presence), observation presence, estimates, passed estimates, incomplete gaps, and (if enabled) a discreet encounter-presence marker with no detail. Each distinction uses shape/pattern/text as well as color. A day opens day detail with all entries and edit actions. Do not declare an ARIA grid unless its keyboard and screen-reader behavior is implemented.

Insights: period history list, recorded start-to-start intervals, known period durations, symptoms alongside dates, and the summaries defined in Insights summary eligibility (average where eligible, range, count, visible exclusions). Averages are labeled as summaries of recorded history and are visually and verbally distinct from estimates; they never use estimate styling, "may", "expected" or "next". No causal or recurring-pattern claims, no fertility or encounter analytics.

Copy: natural, polished, economical English; explanation only where it resolves ambiguity, uncertainty, consequence or decision. UI copy uses no middle dots or dashes as separators; ranges read "December 24 to 28" and separate facts get their own line or element **(product-owner decision, U1 refinement #85, 2026-12-22)**. Never "safe", "confirmed ovulation", probabilities or phase-to-feeling claims. Visual direction per discovery; exact tokens only after concepts pass U1. shadcn/Base UI defaults are starting code, not the design.

Primary visual viewport **(product-owner decision, 2026-12-20)**: iPhone 17 in portrait, 402×874 CSS pixels, in iOS Safari and the installed standalone PWA. These are CSS viewport dimensions, not physical screen pixels. Visual concepts, design reviews, visual screenshots and visual acceptance criteria target this viewport; visual verification needs no device-size matrix. It constrains visual design verification only and does not replace the W1 supported-platform matrix (Supported platform).

Accessibility (mandatory, gate U1; scope per product-owner decision, 2026-12-20): an implementation responsibility of every affected UI change. Required: semantic HTML and appropriate ARIA; accessible names and labels for every control, state and save result; logical keyboard navigation, visible unobscured focus, dialog focus trap and return; sufficient contrast using WCAG 2.2 AA thresholds (text 4.5:1, 3:1 qualifying large text; non-text 3:1); form labels, validation and errors programmatically associated, with accessible status announcements for save results; primary touch targets ≥ 44×44 CSS px; reduced motion respected and motion never delays saving; no color-only meaning. Verified by automated accessibility checks where practical (axe plus reusable keyboard/focus, names/announcements, touch-target, reduced-motion and grayscale checks) at the primary visual viewport. Not required: manual VoiceOver testing, 200% text-scaling validation, dedicated accessibility certification and separate manual real-device accessibility evidence. Removing these verification activities does not relax any requirement above.

### Local persistence

Stores per account database and the control database are as in the [architecture store table](../architecture/README.md#local-persistence-and-durability). Additional contracts:

- One database per account ID plus one origin-level control database. Ownership comes from server-issued identity only. The same approved email maps to the same account ID on any device.
- Reactive projections are keyed by account ID and data revision; account change disposes subscriptions before the next account renders. Projections return only the range/summary a screen needs. A projection emits after each committed command and never for a refused one. No second in-memory health store.
- Index only what queries need (period start, daily observation date, encounter date).
- Schema versions are monotonic; released migrations are immutable; every supported old version has a representative fixture. Migrations preserve date strings and unknown/explicit distinctions. A blocked upgrade closes old connections and prompts reload. A failed migration leaves prior data intact and shows a recovery path (retry, export if readable, restore). Never clear a database to recover.
- Account schema versions are declared in order in `apps/web/src/local/migrations/`, one self-contained file per version (`v<n>.ts`). Opening an account whose upgrade throws returns `migration-failed`; the upgrade transaction aborts and the previous version's data stays readable. Releasing a version adds it to `released.json` with the SHA-256 of its `v<n>.ts` and adds its fixture `fixtures/v<n>.json` (`{ version, stores }`, synthetic data); released versions are the oldest declared ones. `pnpm test` fails when versions do not increase, a released version lacks its fixture, or a released migration file differs from its recorded hash. Until the first production release v1 is unreleased and may change.
- Request persistent storage where supported and show the result honestly; recommend encrypted export. The storage status is `granted` only when `persist()` resolves true, `not-granted` when it resolves false or rejects, and `unsupported` when the API is missing. Reading the status uses `persisted()`, which never prompts, and only a user action calls `persist()`. The status carries a usage or quota estimate only as the browser reported it. Quota or unavailable storage produces `storage-failed`, never a false saved state.
- Evicted or fresh account store: offer restore or new history; never reconstruct from the server. Lost control database: require online sign-in.

### Access and session contract

Mechanism per [ADR 0004](../adr/0004-access-and-browser-trust.md): Cloudflare Access email OTP on the explicit sign-in path, Worker verification of the Access assertion (signature, issuer, audience, expiry, identity) with an established JWT library, then an opaque application session cookie (Secure, HttpOnly, SameSite) with 24-hour server expiry and a hashed session ID in D1. One reviewed allowlist definition provisions both Access and Worker eligibility; disagreement denies. Exact-address canonicalization consistent between provisioning, sign-in and backup ownership; no alias merging or plus-address stripping.

Client access states (one per account on the device):

| State | Allowed | Transitions |
| --- | --- | --- |
| No local access | Sign-in only | Successful online sign-in → Local access granted |
| Local access granted, session valid | Local history; reminder API operations | Session expiry → Local access, session expired; sign-out → Signed out; revocation learned → Revoked |
| Local access granted, session expired | Local history offline; remote operations wait | New sign-in → session valid; sign-out → Signed out |
| Signed out (fenced) | No health display, reads or writes for that account | New explicit online sign-in by the same email → granted |
| Revoked | No access; local data retained until Delete or same-account reapproval | Reapproval and sign-in → granted |

Sign-out sequence: set the durable fence and broadcast to all tabs; fail in-flight commands with `fenced`; clear projections, drafts and undo; queue server pause and session revocation (with cleanup capability if the session has expired); visit Access logout when online. A cookie, cached response or late `/session` result cannot lift the fence; only completion of a new explicit sign-in can. On reconnect, pending sign-out/cleanup drains before any resume or registration. A different approved email signing in gets its own database and never sees another account's projections.

Remote revocation of a fully offline copy is not promised. No local at-rest encryption is claimed as an access barrier.

### Backup contract

Mechanism per [ADR 0005](../adr/0005-portable-encrypted-backups.md) and the [proposed v1 envelope](../architecture/README.md#portable-encrypted-backups): Web Crypto PBKDF2-HMAC-SHA-256 (≥ 600,000 iterations, not silently lowered) deriving a non-extractable AES-256-GCM key; ≥ 16-byte random salt; fresh 12-byte IV; 128-bit tag; exact serialized header authenticated as additional data; owner email, export instant, schema version, summary and all records encrypted together. No plaintext email, dates or counts in the header or suggested file name. Password is never trimmed or transformed, never stored.

Fixed before the first released format (B1 obligations): exact framing, password encoding, KDF and file-size resource caps (after device profiling), compatibility fixtures.

Export: includes all stores' health records, hidden encounters and settings needed to reproduce the dataset; excludes sessions, offline-access state, device registrations, cleanup secrets, server revisions, forecast snapshots and reminder intent. The UI states that hidden sexual entries are included and that a forgotten password is unrecoverable. Export runs entirely on-device and saves via the platform share/download path.

Restore sequence:
1. Require fresh online sign-in for the active account.
2. Check envelope magic/version and resource bounds before key derivation.
3. Derive key, authenticate and decrypt locally. Wrong password or tamper → `decrypt-failed` without distinguishing which.
4. Compare canonical encrypted owner email with the authenticated identity → `owner-mismatch`.
5. Validate the whole data model with boundary schemas and invariants (dates, exclusivity, overlaps, gap anchors, duplicates); migrate old schemas in memory → `invalid-backup` or `unsupported-version`.
6. Preview: backup export date and summary counts; warn when local data revision is newer than the backup; offer export of current history first.
7. Explicit confirmation; freeze local commands; recheck data revision (changed → return to preview).
8. One transaction replaces all health stores and settings, advances dataset generation, removes forecast snapshot and reminder intent, marks reminders pending. Failure (`storage-failed`, interruption) leaves the previous dataset unchanged.
9. Recompute forecasts; reconcile reminders when online; show stale remote schedule state until then.

No merge. No server involvement in any backup byte or secret.

### Deletion contract

Delete tracking data: confirmation dialog stating what is erased (local history, settings, reminder records), what is kept (approved access, external backup files), and, if offline or not yet acknowledged, that already scheduled reminders may arrive until server deletion completes. **(approved spec choice)** The dialog offers an optional backup export first. One transaction clears health stores, settings, forecast snapshot, undo and reminder intent, advances dataset generation, and records minimal pending remote cleanup (action, device epoch, scoped cleanup capability, expiry) in the control database. UI memory and other tabs' subscriptions are cleared. Local deletion and remote deletion are shown as separate states; remote is "pending" until the server acknowledges. Forensic erasure is not promised.

### Reminder planning (client)

- Planning input: current forecast results, reminder preferences, local time and IANA zone, now. Only `available` results are eligible; `paused`/`unavailable`/passed windows produce no instructions.
- Period reminder **(approved spec choice)**: one reminder per planning episode, at the chosen local time, on the first date of the possible-start window or a chosen lead of 1, 2 or 3 days before it; default 1 day before.
- Phase reminders **(approved spec choice)**: at most one reminder per estimated phase transition that the [P1 phase policy](#estimated-cycle-phase-policy-p1) defines (version 1: the estimated luteal start only), never on consecutive days, never mentioning fertility, pregnancy or encounter data; if a phase and period reminder fall on the same date, send one. Phase copy acknowledges estimated timing and never prescribes feelings (for example, "You may be approaching your luteal phase. Take things at your own pace." is illustrative).
- Generic default text: one fixed template with no health category or dates: "You have an update in Bloom." **(approved spec choice, U1 2026-12-22)** Detailed text (opt-in): template ID plus the minimum parameters (period window dates; phase name). Changing the detail setting replaces the schedule; already accepted detailed pushes may still display.
- Bounds (proposed operational bounds, not biological rules, validated in N2): ≤ 16 instructions, ≤ 60 days ahead, within the current planning episode; delivery deadline 15 minutes after due; no indefinite roll-forward when the app is unopened. Exhausted/stale schedules are shown as such.
- DST: nonexistent local time moves forward by the gap; repeated local time uses the earlier occurrence, sent once; Temporal compatible disambiguation; tested.
- On foreground/resume: compare zone, time, preferences, data revision, permission and registration; replace schedule if changed.

### Server API contract

Operations (all JSON, strict schemas, body-size limits, rate limits, same-origin Origin/CSRF checks, `no-store` on sensitive responses, safe error codes only, never another account's data):

| Operation | Auth | Contract |
| --- | --- | --- |
| Sign-in completion | Access assertion | Verify assertion and eligibility; create session; return account ID and canonical email |
| Session status | Session | Return state; never lifts a local fence |
| Sign-out | Session or cleanup capability | Revoke session; pause reminders (remove queued instructions); idempotent |
| Reminder device status | Session | Current device epoch, revision, whether this device is active |
| Register destination | Session | Random device ID + destination (kind/version/opaque value); returns epoch/revision; destination change updates routing without duplicating schedules |
| Confirm handover | Session | One D1 transaction: advance epoch, replace destination, invalidate prior instructions; old device cannot reclaim without a new confirmed handover |
| Replace schedule | Session | Full finite list with expected revision, device epoch and request ID; atomic compare-and-swap; same request ID returns same acknowledgement; older revision fails without change |
| Pause | Session or cleanup capability | Remove queued instructions; keep route |
| Delete reminder data | Session or cleanup capability | Remove route, instructions and control metadata; keep eligibility; idempotent acknowledgement |

Instruction fields only: opaque ID, account, device epoch, schedule revision, UTC due instant, UTC expiry, template ID, bounded template parameters, attempt count, lease. No period history, observations, forecast distributions, broad context, preferences, local time or zone.

Cleanup capability: issued with registration/session, stored hashed, authorizes only pause/delete/revoke for its account and epoch, never reads, creation, handover or renewed access; revoked or old-epoch capabilities cannot affect a newer epoch; no CORS credential delegation; rate limited; expires per retention table.

No generic record CRUD, health search, arbitrary forwarding, callback URL or diagnostic upload endpoint. Alternate Workers/preview routes that bypass the entry point are disabled.

### Scheduler and delivery

- UTC Cron every minute scans indexed unexpired due rows (catching up after delays), atomically claims with status/revision/epoch predicate and short lease, rechecks eligibility (route lease, epoch, revision, expiry) before send. Every dependent statement in a batch carries the same predicate; zero-row results are verified.
- Send via FCM HTTP v1 with a least-privilege service account through an established Workers-compatible OAuth/JWT implementation; access tokens cached in memory only. Destination kind selects `fid` versus token by tested pairing (N1); never mixed by assumption.
- TTL ≤ remaining deadline. Retry transient failures with jittered exponential backoff, honoring Retry-After, ≥ 60 s for throttling, ≤ 5 attempts, never past the deadline. Expired work is dropped. Invalid destination disables routing and removes remaining instructions. Permanent errors fail safely with a coarse operator alert.
- Duplicates are possible after timeout-after-acceptance; stable notification tag = instruction ID plus short-lived local dedupe; single display path. No exactly-once claim.
- Service worker shows a visible notification for every push, validates payload as data, opens the fixed same-origin Today route on click; signed-out state is respected. If a locally known stale instruction must still display, use generic text.

### Retention and operator access

Implement the [architecture retention table](../architecture/README.md#backend-data-access-and-retention) as the proposed policy: sessions ≤ 24 h (expired swept within 1 h); instructions removed on success/cancel/replace, terminal rows purged within 1 h; route/control leases expire within 61 days of last authorized refresh; dedupe receipts ≤ 24 h; safe operational events ≤ 7 days; no schedule archive. Sweeper runs on Cron with failure alerting. Restored server database starts with delivery disabled and invalidates routes/sessions. D1 console/export restricted to the MFA-protected deployment administrator; no support/admin read UI. Provider-side retention (Access logs, Cloudflare metadata, D1 Time Travel, Firebase installation deletion) is inventoried under R1 and never presented as immediate erasure.

### Privacy, security and trusted-code controls

Implement every mandatory control in [ADR 0004](../adr/0004-access-and-browser-trust.md#mandatory-security-requirements) and the [architecture security policy](../architecture/README.md#authentication-local-access-and-security). In summary, acceptance requires: no remote third-party executable code or prohibited SDKs; minimal reviewed, pinned, self-hosted dependencies with documented purpose; frozen installs, lockfile review, CI and recurring vulnerability scans with no global muting; enforced CSP (default deny, scripts/workers self only, no unsafe-eval/inline scripts, connect self plus verified Firebase endpoints, `base-uri 'none'`, `frame-ancestors 'none'`, constrained forms/images/fonts, `style-src 'self'` unless a measured, reviewed exception); per-runtime outbound allowlists (browser, service worker, Worker, CI); secrets only in Worker bindings; HTTPS/HSTS. `pnpm artifact:check` enforces the no-remote-script, prohibited-SDK and no-secret rules on the built artifact in `pnpm verify`. `pnpm outbound:check` enforces the per-runtime allowlists in [outbound.json](../../outbound.json) on first-party source in `pnpm verify`.

Diagnostics: no automatic exception or state upload. Worker metrics allowlist only: release ID, static route category, coarse status/error code, duration bucket, aggregate counts. Client maps errors to safe local codes. Provider body/header capture, delivery analytics and user-level dashboards disabled and verified with synthetic markers.

Physical-device limitation and residual trust risks are disclosed in-app (Settings/privacy) in plain language, without claiming encryption or device protection.

### PWA lifecycle and deployment

- One HTTPS production origin, stable manifest identity/scope/start URL, standalone display, one root custom worker (injectManifest).
- Precache the complete static shell, routes/chunks, icons, local fonts. Navigation fallback for app routes only; never `/api`, auth callbacks or provider requests. API/auth/push/backup traffic is network-only and never cached. Offline readiness is reported only when the worker controls the page and required assets are present.
- Update: waiting-worker prompt; commit active edits, offer backup before a storage upgrade, quiesce tabs, then activate/reload deliberately. No unconditional `skipWaiting` or auto-reload; keep old assets for supported clients; content-hashed immutable assets; HTML/worker/version revalidate. Backend contracts deploy before clients that need them. Never roll old code onto newer data.
- Foreground start/resume checks updates and reconciles pending work when authorized; no reliance on background sync, timers or worker memory.
- Separate development and production environments, D1 databases, Access policies and Firebase projects; remote development doubles as staging and never gets real health fixtures or production destinations ([ADR 0009](../adr/0009-two-remote-environments.md)). Deploy the checked immutable artifact from the verified commit; pinned tooling/actions; protected credentials and environments; no direct dashboard edits; audited production changes; rehearsed rollback.

### Supported platform

Installed iPhone Home Screen PWA. The supported matrix (current iOS plus a declared minimum, specific device models including the slowest supported) is declared from tested evidence during W1/N1, not guessed. Android is not a target. The primary visual viewport (Presentation contracts) constrains visual design verification only; it does not narrow this matrix or W1's offline durability, storage, update and performance validation across it.

### Engineering standards carried forward

- Production quality despite small audience.
- `pnpm verify` is the single verification entry point reused by CI: frozen install, formatting, strict type check, type-aware lint, unused code/dependency checks, import restrictions, tests, production build, artifact/privacy checks.
- `pnpm verify` passes locally before every push and runs in CI on every pull request and every push to `main`; a red `main` is fixed forward; no agent weakens a check to make a change pass; guardrail changes are explicitly scoped, justified, and pushed only after the maintainer approves the diff.
- No code comments by default (exceptions: legal/tool metadata, rare essential non-obvious constraints); enforced mechanically where sound plus review. No coverage, file-size or comment quotas.
- Routine approved work integrates only through a pull request that the merge queue squash-merges once `Merge check` passes ([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)); no bypass scripts, `--no-verify` or force pushes to `main`. A rebased PR branch is pushed with a lease on its last head (`pnpm pr:rebase`).
- Pin Node, pnpm and tool versions; dependency additions documented and reviewed; copied shadcn code reviewed as application code.
- No personal health data or secret values in fixtures, examples, traces or screenshots; synthetic data only.

## Testing Decisions

### What makes a good test

Test external behavior through the highest available seam; never assert on implementation details such as table layouts, internal call order or private helpers. Each test should fail for a user-visible or contract-visible regression and survive refactoring. Prefer real transactions, real date arithmetic and real schema validation over mocks; inject only time, randomness, storage failure and outbound provider responses. Stronger verification is required for data loss, access boundaries, offline transitions, backup/restore, predictions and reminder changes. Report evidence (commands run, device/OS/build, results), not confidence.

### Seams (confirmed)

1. **Domain interface**: pure functions for calendar dates, validation, summaries, prediction evaluation and reminder planning. Vitest plus fast-check properties.
2. **Local command/query interface**: account-scoped commands and projections, against fake IndexedDB in Vitest for breadth and confirmed in Playwright WebKit for browser semantics (transactions, versionchange, quota, cross-tab). Primary seam for logging, corrections, gaps, pause, sign-out fence, delete, restore and reminder intent.
3. **Backup file interface**: export/inspect/replace, invoked through seam 2; known-answer vectors from standard primitives, tamper/wrong-password/owner/version/size failures, round trips.
4. **Worker boundary**: HTTP operations and the Cron handler against local D1 in Cloudflare's supported local test environment, with injected clock and a fake FCM/OAuth transport at the outbound fetch edge; plus the remote development environment for real SQL/cron/auth.

Plus Playwright journeys over the built PWA and local Worker (synthetic data, storage and network-egress inspection, axe checks), and a recorded real-iPhone evidence protocol (model, OS/build, installed context, release, result) for gates that desktop or simulator runs cannot satisfy.

### Prior art

Prior art is the approved test strategy in the [architecture quality section](../architecture/README.md#quality-validation-and-release-gates) and the scenarios in [validation-scenarios](../discovery/validation-scenarios.md). The first tickets establish the patterns (fixture builders, property generators, IDB harness, Worker harness) that later tests reuse. Domain tests reuse `packages/domain/src/test-support/`: fast-check arbitraries for valid, impossible and malformed dates, time zones and offset-transition days, and synthetic builders (`day`, `clockAt`, `localClock`, `startOfDayClock`, `withAmbientTimeZone`), and arbitraries for valid, end-before-start and malformed periods and for non-overlapping period histories with and without incomplete history gaps (`periods`, `endBeforeStartPeriods`, `malformedPeriodInputs`, `periodPlacements`, `periodHistories`, `gappedHistories`), and arbitraries for daily observations and sexual encounters with any mix of omitted and explicit answers, non-empty selections, disallowed values and mixed exclusive sets (`dailyObservations`, `recordedDailyObservations`, `sexualEncounters`, `selections`, `disallowedValues`, `mixedDischargeSets`, `mixedProtectionSets`). Local command tests reuse `apps/web/src/local/test-support/`: a fresh fake-IndexedDB factory per test, an opened test account with an injected clock and sequential IDs, a test-only fence setter, a dump of every account store, a seeder that writes a store dump at a chosen schema version, command probes for a hook between validation and the transaction and an injected storage failure before commit, and the migration check over the released versions, their fixtures and hashes. Importing it lets Dexie live queries run in Node; projection tests record emissions and await the next one instead of waiting.

### Required properties and regression suites

- Dates: valid/invalid generation; add/compare/inclusive span; month/year/leap boundaries; round trip through persistence, migration and backup unchanged under any device timezone; "today" assignment around local midnight.
- Selection rules: discharge exclusivity; mood set semantics; symptom presence without intensity; omitted versus explicit (No flow, No spotting noticed, None noticed, Not sure, No method used, orgasm No/Unsure).
- Insights summaries: for arbitrary histories with gaps and unknown ends, averages, ranges and counts use exactly the eligible values defined in Insights summary eligibility; excluded counts equal the ineligible items; adding or changing optional observations or encounters never changes cycle or duration summaries.
- Noninterference: arbitrary observation/encounter changes never change any prediction output (enforced by type and by property).
- Period invariants: end ≥ start; overlap rejection; no auto-merge/split; gap re-anchoring.
- Prediction safety regressions (per output, using P1-selected criteria once defined): no output for insufficient/unsupported/paused/contraception inputs; no default other than the documented 28-day starting cycle; passed window not rolled forward; stale snapshot invalidated on every trigger; provenance and uncertainty present on every available result; no forbidden wording in rendered outputs or reminder templates.
- Command concurrency: stale revision conflicts; late completion cannot overwrite newer state; fence checked inside transactions.
- Import: round trip of all fields including hidden encounters; every rejection preserves the current dataset.

### Acceptance criteria

Each criterion is observable through the named seam. Stories map in parentheses.

**Dates (1)**
- A1.1 An entry created at 23:59 local is assigned that day; at 00:00 the next. Changing the device timezone afterwards changes no stored or displayed date. (23, 83, 96)
- A1.2 December 1–5 has duration 5; February 28 to March 1 spans are correct in leap and non-leap years; impossible dates are rejected at command and import. (24, 26)

**Period history (2)**
- A2.1 Recording a start without an end leaves end unknown indefinitely; Today and Insights never show an end, a duration or "ongoing". (16, 23)
- A2.2 End before start returns `invalid`; an overlapping period returns `conflict` naming the other period; nothing changes in either case. (26, 27)
- A2.3 Flow, No flow, Spotting noticed or No spotting noticed entries on any date never change period boundaries; spotting before a start does not move it. (34, 35)
- A2.4 Marking a gap excludes its interval from start-to-start intervals in Insights and from prediction inputs; editing or deleting an anchor either re-anchors atomically or returns `resolution-required`. (30–32, 75)

**Observations and encounters (2)**
- A3.1 Each approved field stores exactly the approved values; blank remains unknown after save, reload, migration and backup round trip. (33–41, 47)
- A3.1a Spotting stores exactly Spotting noticed, No spotting noticed or not recorded; tapping the selected option clears it to not recorded; each state survives reload, migration and backup round trip and coexists with every flow value. (34, 34a)
- A3.2 Mixed exclusive discharge sets are rejected by command and import; the UI clears other choices when an exclusive one is selected. (41)
- A3.3 Two encounters on one date keep independent details; blank protection differs from No method used; blank orgasm differs from No and Unsure. (50–53)
- A3.4 Disabling the section hides tools, entries and markers everywhere while records remain and are included in backups; re-enabling restores them. Encounter details never appear on Today, Calendar cells or notifications. (55–58)
- A3.5 Recording any encounter method leaves the ongoing contraception setting unchanged. (60)

**Autosave (2)**
- A4.1 Saved feedback appears only after `committed`; injected storage failure shows unsaved with retry and no saved message; closing the view never discards a committed change. (43, 45)
- A4.2 Undo reverses the last committed change via an inverse command; undo after an intervening change returns `conflict`. (44)

**Insights (1, 2)**
- A4a.1 Cycle-length and period-duration averages appear only with at least 3 eligible values, always with count and range, labeled as summaries of recorded history; with fewer, individual values and count are shown without an average. (74a)
- A4a.2 Intervals containing an incomplete gap, open boundary intervals and periods with unknown end are excluded from averages, ranges and counts and shown as a visible excluded count; no other value is dropped. (75)
- A4a.3 Averages never appear on Today, Calendar estimates or reminders, never use estimate styling or forecast wording, and are not inputs to prediction evaluation (type-enforced). (74a)
- A4a.4 Symptom summaries show days recorded present and their dates only; unrecorded days are not counted as absence; no causal or pattern statement is rendered. (74b, 76)

**Prediction (1, gated by P1)**
- A5.1 With every output's policy not enabled, all outputs return `unavailable: output not enabled` and no estimate or estimate-based reminder appears anywhere.
- A5.2 Manual pause or contraception "Using" returns `paused` for all four outputs; logging remains available; reminder instructions for them are removed on next reconciliation. (21, 62, 63)
- A5.3 Resuming re-evaluates from current data; the previous snapshot is never shown again. (64)
- A5.4 A passed window stays displayed as past with the check-in; advancing the reference date by any number of days does not move it; Not yet changes no records or results. (18, 19)
- A5.5 Any period/gap correction, context change, pause change, restore or policy version change discards the snapshot and marks reminders pending. (70)
- A5.6 For each output, once P1 defines criteria: supported inputs produce `available` with provenance and uncertainty; each documented unsupported condition produces the documented `unavailable` reason. (14, 22, 66, 67)
- A5.7 No rendered text in Today, Calendar, Insights, reminders or derived output contains safe-day, effectiveness, probability, confirmed-ovulation or phase-to-feeling language (wording regression list maintained with the copy). (68, 69)

**Access (2, 4, E2E; gated by A1)**
- A6.1 Non-allowlisted email cannot obtain a session; Access and Worker allowlist disagreement denies.
- A6.2 After sign-in, offline cold start opens local history even after the 24-hour session expires; remote operations queue. (3)
- A6.3 After sign-out, no tab can read, write or display that account's history; a replayed old cookie or delayed session response does not lift the fence; only a new explicit sign-in by the same email does. (4, 6, 7)
- A6.4 A second approved email on the same device sees only its own database; the first account's projections are disposed before render. (5)
- A6.5 CSRF/Origin, wrong content type, oversized body, user-supplied account ID and cross-account requests are rejected with safe codes.

**Backup (3; gated by B1)**
- A7.1 Export followed by restore reproduces every record and field, including hidden encounters, with identical dates when export and restore device timezones differ. (90, 96)
- A7.2 Wrong password, tampered header or ciphertext, different owner, unsupported version, oversize/over-work-factor file, invalid records, quota failure and interruption each fail with the defined result and leave the current dataset byte-for-byte equivalent. (95)
- A7.3 Preview shows backup date and summary, warns when local data is newer, offers export, and requires confirmation; a local change during preview forces a new preview. (93)
- A7.4 After restore, dataset generation advanced, forecasts recomputed, reminder intent pending; no sessions, registrations or secrets imported. (97)
- A7.5 No backup byte, password or key appears in any network request during export or restore (egress inspection).

**Deletion (2, 4)**
- A8.1 Offline delete erases all local health stores immediately and shows remote deletion pending; reconnect sends the cleanup; completion is shown only after acknowledgement; eligibility remains. (98, 99)
- A8.2 Cleanup succeeds via capability after the session expired; an old-epoch capability cannot affect a newer epoch.

**Reminders (1, 2, 4, E2E, device; gated by N1, N2, R1)**
- A9.1 Reminders are off by default; permission is requested only after an explicit enable action. (77)
- A9.2 Generated instructions contain only the approved fields; generic template carries no category or dates; detailed parameters appear only with opt-in. (80)
- A9.3 Paused, unavailable, passed or signed-out states produce zero instructions after reconciliation. (82)
- A9.4 Schedule respects ≤ 16 instructions, ≤ 60 days, current episode; DST nonexistent/repeated times resolve per policy and send once. (83)
- A9.5 Concurrent replacements, duplicate request IDs, out-of-order revisions and overlapping Cron claims leave exactly one consistent schedule; a stale device cannot reclaim routing after handover. (85)
- A9.6 Transient errors retry with backoff within the deadline and ≤ 5 attempts; Retry-After respected; expired work dropped; invalid destination disables routing. (89)
- A9.7 Offline changes show pending updates until acknowledged. (84, 87)
- A9.8 Notification click opens Today; a signed-out user remains signed out. (88)

**PWA (E2E, device; gated by W1)**
- A10.1 Installed app cold starts offline with all routes and logging after offline readiness is shown. (101, 102)
- A10.2 Update never reloads during an uncommitted edit; old tabs keep working until quiesced; failed migration preserves data with recovery path. (103–105)
- A10.3 Quota/storage denial shows actionable non-sensitive feedback and no false saved state; evicted store offers restore or new history. (106, 107)

**Accessibility (E2E, automated; gated by U1)**
- A11.1 At the primary visual viewport, automated accessibility checks pass on every listed state of Today, Calendar (including day reading/selection), Insights, logging, dialogs and Settings: axe reports no violations; keyboard order, visible focus and dialog focus return; accessible names, form labels, validation errors and save-result announcements; primary touch-target size; reduced-motion rendering. (108–110, 112)
- A11.2 Recorded, estimated, passed, uncertain, selected and error states are distinguishable in grayscale screenshots at the primary visual viewport.

**Privacy and operations (E2E, Worker, CI; gated by T1, O1, R1)**
- A12.1 With synthetic sensitive markers in every store, triggered storage, prediction, backup and network failures produce no marker in Worker logs, metrics, provider reporting or any outbound request beyond approved reminder fields. (115)
- A12.2 No route, endpoint or role can read health history; the API surface equals the operation table above. (114)
- A12.3 Built artifact contains no remote script references; CSP header enforced on every response; outbound destinations per runtime match the allowlist.
- A12.4 Each CI gate fails on a seeded representative violation; CI runs every gate on every push to `main` and a failure marks the commit red. (118, 119)

### Validation gates (engineering obligations)

All gates are **unpassed**. A gate passes only with recorded evidence; tests written in advance do not pass it. When a gate fails or its evidence is unobtainable, stop the dependent work it blocks, record the failure, and escalate. Never convert a failure into silent scope reduction (in particular, phase and fertility outputs may not be dropped), weakened checks or invented thresholds.

| Gate | Required evidence | Blocks | Escalation on failure |
| --- | --- | --- | --- |
| T1 trusted-code controls | Dependency and per-runtime outbound inventories; no prohibited scripts/SDKs; lockfile, frozen installs, scans, change review; enforced CSP; protected build/deploy; synthetic no-health/secret-egress tests | Security implementation acceptance; production release | Security review; no trust-model reopening without material evidence |
| P1 prediction (per output) | Recorded policy: method/version with cited sources, eligibility and 28-day starting-cycle use, variability/completeness rules, uncertainty with widening/withholding, contraception resumption, unavailable cases, estimate label and explanation copy; product-owner approval; regression suite | Enabling each output and its reminders; complete MVP release requires all four | A rule with no citable source goes to the product owner; the output is not dropped |
| L1 local integrity | Command invariant/property tests; browser IDB transactions, blocked upgrades, failures, revisions, cross-tab account isolation; migrations from every supported schema | Local writes release; migration; restore | Fix before release; never clear data |
| B1 backup | Format review; fixed framing/encoding/caps; known-answer and interoperability tests; tamper/wrong-password/owner/version/size failures; all-field and hidden-entry round trips; real-iPhone Files export/import; no network secrets | Backup/restore release | Reconsider Argon2id only via security review/profiling evidence |
| A1 auth | Installed-iPhone OTP round trip and return to installed context; stable owner mapping; account switch; post-sign-out online reopen; offline expired session; CSRF/authorization negatives; cleanup after expiry; Access logout behavior | Access/session release | Review mechanism within ADR 0004 |
| N1 push integration | One worker plus pinned FCM registration/send pair; real iPhone foreground/background/closed; permission denial/revocation; refreshed destination; no duplicate display; no sensitive SDK diagnostics | Push implementation choice | Direct Web Push only as reviewed contingency on a documented blocker; iOS feasibility is not reopened |
| N2 lifecycle | D1 claim/replacement races; duplicate/out-of-order requests; timeout-after-acceptance; retries/deadlines; handover; restore; offline sign-out/delete; provider invalidation; DST/travel | Reminder release | Fix or revise bounds with evidence |
| R1 retention | Measured sweeps; least-privilege roles; provider retention inventory incl. D1 Time Travel and FID deletion; no health-bearing logs; disaster restore cannot reactivate schedules | Any production server persistence | Product review if provider bounds materially conflict with approved deletion/privacy behavior |
| W1 PWA durability/update | Real installed iPhone offline cold start, all routes/logging, quota/storage denial/loss, update during drafts and old tabs, failed migration/activation, file restore; declared support matrix; performance baselines on slowest supported device | Offline/update release | Fix; budgets set from measurement |
| U1 accessibility/design | Reviewed visual concepts with real states at the primary visual viewport; automated checks (axe, keyboard/focus, names, labels and announcements, touch targets, contrast tokens, reduced motion, grayscale non-color) passing on every listed state; product-owner visual review of screenshots at the primary visual viewport. Not required (product-owner decision, 2026-12-20): manual VoiceOver testing, 200% text-scaling validation, dedicated accessibility certification and separate manual real-device accessibility evidence | Affected UI integration/release; visual tokens | Quality-gate failure for affected work |
| O1 operations | CI gate violations demonstrably fail; protected `main` (ruleset requires a PR and `Merge check`); secret/dependency checks; synthetic egress tests; safe alerts; expiry failure drill; rollback rehearsal | Production release | Fix before release |

Discovery's engineering-owned gates map onto these: prediction evidence → P1; security and access → T1, A1, R1; recovery → B1; reminder lifecycle → N1, N2; storage/durability → L1, W1; dates/reminder clock → date properties in L1/B1 plus DST in N2; accessibility → U1; support/UX → W1, U1; codebase enforcement → O1.

Performance: record baselines on the slowest supported physical iPhone for cold/offline start, committed logging, calendar navigation, migration and backup at a representative large synthetic history; set budgets from those measurements and gate regressions. No invented latency or volume numbers.

## Out of Scope

- Pregnancy-chance or risk estimates, conception-support workflows, contraceptive guidance, diagnosis, ovulation confirmation.
- Pregnancy, postpartum and perimenopause programs; forecasting bleeding around contraception schedules.
- Cloud health storage, automatic backup/recovery, multi-device health synchronization, restore merging, account-email transfer.
- Separate app privacy lock, PIN or device-unlock flows; local at-rest encryption presented as access protection.
- Android as a target; languages other than English; theme preference.
- Advertising, product analytics, session replay, third-party diagnostic SDKs, crash/state uploads, tag managers, remote feature commands.
- Admin/support read interfaces or any operator health-history access path.
- Email reminder fallback, daily phase nudges, background sync, local timer alarms, exactly-once delivery.
- Personal-pattern statements derived from observations (for example "You've logged lower energy around this time before"); research recommended them but they were not approved.
- A predicted bleeding run (estimated period duration) as a displayed output. If later wanted, it is a separate output with its own P1 gate.
- New tracking dimensions, alternative export formats or data sharing.
- Ticket creation, scaffolding and tool configuration (follow-on work).

## Further Notes

### Interpretations (approved in specification review; no material contradiction found)

- "Do not infer a past period is complete merely because a later one exists" is read as: a later period never establishes an earlier period's end date. Interval completeness for cycle length rests on the absence of an incomplete-gap marker, as the glossary and architecture define; P1 may add robustness rules for prediction input.
- "Ongoing hormonal contraception" not set is treated as not pausing; only an explicit "Using" pauses. P1 decides per output whether fertility/phase eligibility requires the context to be explicitly answered. Discovery forbids sexual questions in onboarding; contraception context stays in Settings unless a future product decision changes onboarding.
- Phase-reminder events are defined by the [P1 phase policy](#estimated-cycle-phase-policy-p1) rather than by a fixed four-phase model, because research shows the four-part model is an educational simplification.
- "Delete tracking data removes server reminder records" and "preserves approved access" are satisfied by deleting route, instructions and control metadata while keeping account eligibility.

### Specification review outcome

Approved by the product owner on 2026-12-20 ([provenance](../discovery/period-tracker.md#specification-review-refinements)):

- Approved spec choices: overlap rejection with explicit conflict resolution; optional Solo/Partnered classification; undo limited to the most recent change; Not yet dismisses the check-in for the current day; period reminder timing and default; phase reminder frequency restrictions; optional backup export before deletion; verified protection-method vocabulary.
- Refinements applied: three-state spotting (Spotting noticed, No spotting noticed, not recorded); Insights averages with range and count under explicit eligibility rules.
- The four interpretations above are approved.

The remaining spec choices (gap resolution-required flow, generic reminder template copy, the 3-value minimum for displaying an Insights average, and the protection-method grouping presentation) were approved in U1 review on 2026-12-22 ([#15](https://github.com/BraveHeart-tex/Bloom/issues/15)) and are recorded at their rules above.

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
