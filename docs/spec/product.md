# Product scope and user stories

## Problem Statement

An adult who tracks their own period, including variable cycle timing, wants to be prepared for their next period and remember their personal patterns with very little effort. Mainstream trackers store reproductive health history in the cloud, collect analytics, present estimates with false precision (fixed 28-day cycles, a single "ovulation day", implied safe days), blur what the user reported with what the app guessed, and assume daily engagement. The user needs a private, trustworthy companion on their iPhone that keeps health history on the device, works offline, is honest about uncertainty and missing information, sends discreet optional reminders, and can be recovered on a replacement phone only by its owner, without the operator being able to inspect anyone's history.

## Solution

Bloom is an installed iPhone Home Screen PWA, in English, for a small email allowlist of approved users. After one online sign-in, the user can view, log and correct history offline. Period start dates alone provide core value: Today shows where the user is with their period and, when evidence supports it, a possible-start window such as "Your period may start December 24 to 28." Optional daily observations (flow, spotting, symptoms, mood, energy, discharge) and an opt-in sexual-activity section are descriptive and never change forecast dates. Calendar holds dated entries and corrections; Insights summarizes recorded history with incomplete data visible.

Estimates (possible-start window, estimated ovulation date, fertile-window estimate, estimated cycle phase) are always visibly distinct from recorded observations, each follows its own documented, cited policy, and each is unavailable rather than invented when its policy cannot support the data, when the user has paused predictions, or when ongoing hormonal contraception is set. Reminders are off by default, generic by default, occasional for phases, and routed to one active device. Full history stays in account-local browser storage; the server holds only identity, session and minimal upcoming reminder metadata under bounded retention. Recovery is a user-saved, password-encrypted backup file, encrypted and decrypted on-device and restorable only by the same approved email.

## User Stories

### Access and accounts

1. As an approved user, I want to sign in once online with the Google account for my allowlisted email, so that I can start using Bloom without managing another password.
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

12. As a new user, I want onboarding to ask for my latest period start, my usual period length and my cycle length, and let me skip any of them or close it, so that I can start immediately.
13. As a new user who skipped, I want a useful empty state with an obvious way to record my next period, so that the app is not a dead end.
14. As a user with too little history, I want no personalized forecast shown, so that I am not misled by invented dates.
15. As a user, I want Today to answer "Where am I with my period?" with one clear logging action, so that the most common task is one tap away.
16. As a user whose period has started and whose last day is not yet recorded, I want Today to show when it started and offer to add the last day, without implying I am still bleeding, so that unknown stays unknown.
17. As a user with an eligible estimate, I want a headline like "Your period may start December 24 to 28", so that I can prepare with honest uncertainty.
17a. As a user whose cycle length doesn't change, I want to set it myself and see one expected day, such as "Your period may start around July 22", so that the estimate follows what I know about my cycle.
18. As a user whose possible-start window passed without a new entry, I want the past estimate kept and an optional "Has your period started?" check-in with Log period and Not yet, so that the estimate is not silently rolled forward.
19. As a user who answers Not yet, I want that answer to change nothing in my records or forecasts, so that a passing check-in does not become a fake observation.
20. As a user, I want fertility and phase information available as secondary detail on Today, so that it does not compete with period status.
21. As a user with predictions paused or contraception context set, I want Today to say estimates are paused while logging stays available, so that I understand why no forecast appears.
22. As a user with an unavailable estimate, I want a concise reason, so that I know what would change it.

### Period history

23. As a user, I want to record a period start date (defaulting to today) and add the last bleeding day later, so that daily logging is not required.
23a. As a user who knows when my period will end, I want to choose a last day up to 14 days ahead when I record it, so that I don't have to come back to add it.
23b. As a user whose periods usually last the same number of days, I want to set that length and have the last day filled in for me to check, so that recording a period is one step.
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
36. As a user, I want to tap cramps/pain, lower back pain, leg pain, headache, bloating or breast tenderness to record presence, and optionally add Mild, Moderate or Severe, so that I do not have to rate everything.
37. As a user who records a symptom without intensity, I want it stored as present with intensity unspecified, not Mild, so that nothing is implied.
38. As a user, I want to select any of Happy, Calm, Neutral, Irritable, Anxious, Sad, Sensitive, Mood swings for a day, so that mixed moods are possible and Neutral is an explicit answer.
39. As a user, I want to record energy as Low, Usual or High relative to my typical energy, so that I can note it without inference from other entries.
40. As a user, I want to select discharge textures Sticky, Creamy, Watery and Stretchy/egg-white-like in combination, so that I can describe what I noticed.
41. As a user, I want None noticed and Not sure to each stand alone and clear other discharge choices, so that exclusive answers stay consistent.
42. As a user, I want optional observations never to change forecast dates, confirm ovulation or suggest a diagnosis, so that logging stays descriptive.
43. As a user, I want selections to autosave with feedback that reflects whether the save actually succeeded, so that I can trust that the answer I see chosen is saved.
44. As a user, I want an easy undo when my last tap erased two or more answers, so that a mis-tap is harmless.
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
79a. As a user, I want the period reminder a few days early, 2 by default, so that I am prepared before my period or its symptoms start.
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
