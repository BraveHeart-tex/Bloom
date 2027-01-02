# Period tracker discovery

Status: interview decisions consolidated and final review feedback incorporated; ready for discovery closure and architecture review, not a final specification. Started 2026-12-20. Read [the current decision digest](README.md) first; this file preserves interview provenance, including explicitly superseded decisions.

## Confirmed direction

Source: initial product brief.

- A polished consumer period tracker, delivered as a mobile-first PWA with a native-app-like experience.
- Warm, comforting, approachable, trustworthy, and visually refined; avoid clutter, clinical presentation, childishness, and generic generated styling.
- Everyday interactions should require little effort. Value must not depend on constant engagement or extensive logging.
- Privacy-conscious handling of reproductive health data and honest communication of prediction uncertainty.
- Flo and P.C. are references to investigate, not feature requirements.
- Discover product and domain requirements before choosing implementation details.
- Ask one question at a time with a recommendation and rationale.
- No implementation, scaffolding, final specification, or issue creation during discovery.

## Confirmed interview decisions

### Q1: Primary product promise

Help the user feel prepared for their period and remember their own patterns, with very little effort. Confirmed by the user on 2026-12-20.

Preparedness is the organizing priority. Useful history supports that promise. The product must not depend on daily engagement. Q1 itself does not approve fertility features or symptom scope. Fertility and sexual-activity scope was subsequently extended in Q8; target life stage remains unresolved.

### Q2: Core audience

Adults tracking their own periods for everyday preparedness, including people whose cycle timing varies. Confirmed by the user on 2026-12-20.

Core usefulness must not assume a predictable 28-day cycle or perfect logging. Recording and reviewing history should remain useful when forecasts are less useful. Specific support for hormonal contraception, postpartum changes, perimenopause, and other reproductive circumstances remains unresolved.

### Q3: Minimum logging and optional observations

Period dates alone must provide core value. Symptom, mood, and other logging is entirely optional. Confirmed by the user on 2026-12-20.

Someone who only records periods must still receive useful history and, when supported by available data, an estimated next-period window. Opening the app only around a period is successful use; daily engagement is not required. Additional observations can support remembering personal patterns without becoming an obligation. An unlogged symptom is unknown, not an assertion that the symptom was absent.

This does not yet resolve which period dates are required, how incomplete periods are represented, which optional observations belong in the MVP, or forecast eligibility and calculation.

### Q4: Unreported period end

An actual period end remains unknown until the user confirms it. Confirmed by the user on 2026-12-20.

An estimated duration may support planning when clearly distinguished from recorded history. Never silently record an estimated end as an actual end, or infer continuous bleeding from the absence of an end entry. Users can enter the actual end retrospectively or leave it unknown. An unknown end alone does not establish whether bleeding is ongoing.

Example: a start recorded on December 1 with no end entry, reviewed on December 10, establishes neither ten days of bleeding nor an end after a typical duration. End-date semantics were subsequently resolved in Q5; precise start-date guidance remains open.

### Q5: Period end date semantics

The recorded period end date is the last day of menstrual bleeding, included in the recorded interval. Confirmed by the user on 2026-12-20.

Example: bleeding on December 1 through December 5, with no bleeding on December 6, is recorded as December 1–5, lasting five calendar days. Interaction wording should explicitly identify the last day of the period; avoid relying on the ambiguous phrase "My period ended today." Spotting was subsequently addressed in Q7; interrupted bleeding classification remains unresolved.

### Q6: Period entry interaction

Period logging centers on recording a start and, optionally later, the last bleeding day. Users do not need to mark every day. Confirmed by the user on 2026-12-20.

Support a quick "Started today" entry, adding the last day when convenient, and retrospective entry by selecting dates. Daily flow and symptom detail remain optional. Missing daily entries do not create gaps in a period recorded through its boundaries. An unreported end still remains unknown under Q4. This answer does not establish how to classify explicitly reported interruptions in bleeding or spotting.

### Q7: Separate spotting observations

Users can optionally log spotting separately. A spotting entry does not automatically start or extend a period. Confirmed by the user on 2026-12-20.

Example: spotting on December 1 followed by a user-recorded period start on December 3 preserves December 3 as the start used for cycle history. Either entry can be corrected later. The app records the user's report without diagnosing the cause. Treatment of spotting overlapping a recorded period and explicitly interrupted bleeding remains open.

### Q8: Fertility estimates and sexual-activity logging

The user selected a broader MVP scope than the recommendation: include ovulation dates and fertile windows; exclude pregnancy-chance estimates. Also include optional sexual-activity logging. Confirmed by the user on 2026-12-20.

Orgasm and type of protection were raised as desired examples to investigate, referencing Flo. Exact fields, labels, whether records describe individual encounters or whole days, and privacy interactions remain unresolved. These examples are not independent verification of Flo's behavior.

Existing principles still apply: estimates must be distinguishable from recorded observations, and period dates alone must provide core value without sexual-activity logging. Intended use of fertility estimates, applicability, presentation, uncertainty, algorithm requirements, and validation remain open. No contraceptive effectiveness or medical-use claim is approved by this scope decision.

Research completed: [fertility and sexual-activity findings](fertility-and-sexual-activity-research.md). Recommendations in that research are not confirmed decisions. Flo's documented Sex and sex drive category is verified; exact current orgasm choices, method controls, and daily-versus-encounter granularity remain unverified.

### Q9: Intended use of fertility estimates

Ovulation and fertile-window estimates serve optional cycle awareness. Period preparedness remains the primary product job. Confirmed by the user on 2026-12-20.

A dedicated workflow to support attempts to conceive is outside the agreed MVP purpose. This does not remove the fertility estimates included in Q8. Applicability, uncertainty presentation, and medical-use boundaries still require explicit discovery. Research recommendations are not automatically accepted through this answer.

### Q10: Sexual-activity entry granularity

Each sexual-activity entry represents an individual encounter; multiple encounters may be recorded on the same calendar day. Confirmed by the user on 2026-12-20.

Only the date is required, defaulting to today. Additional details remain optional. Orgasm and reported protection details, if supported, belong to their encounter rather than an ambiguous daily aggregate. Calendar views may summarize the day's entries. Exact times and partner details are not required for this purpose. The exact optional fields, types of activity, editing interactions, and privacy controls remain unresolved.

### Q11: Reported protection methods

Protection logging records specific user-reported methods and allows multiple selections per encounter. Confirmed by the user on 2026-12-20.

For example, a user can report a condom alongside ongoing contraception such as the pill or an IUD. Do not collapse these reports into a single "protected" flag: pregnancy prevention and STI protection are different concepts. Method entries do not establish correct use or effectiveness and do not produce risk calculations. An omitted field means not recorded; an explicit "No method used" answer is distinct. Exact method choices and the interaction between ongoing contraception and encounter-level entries remain unresolved.

### Q12: Orgasm logging

An encounter may optionally record whether the user experienced orgasm, using "Yes," "No," or "Unsure." Confirmed by the user on 2026-12-20.

The field describes only the user's own experience. Leaving it blank means not recorded, distinct from both "No" and "Unsure." Use neutral presentation, such as "Did you experience orgasm?" Do not frame orgasm as a success measure. Counts, ratings, and partner orgasm information are outside this agreed field's scope.

### Q13: Sexual-activity scope

Sexual-activity logging covers both partnered and solo activity. A broad activity label is optional. Confirmed by the user on 2026-12-20.

Users can log an encounter first and optionally identify the activity; do not assume that an encounter implies intercourse or a partner. Protection details remain optional and must not be presented as relevant to every activity. Exact activity choices and any detail beyond a broad label remain unresolved.

### Q14: Opt-in sexual-activity section

Status: superseded in part. On 2027-01-02 the product owner made the section on by default ([#756](https://github.com/BraveHeart-tex/Bloom/issues/756)); a saved choice to turn it off is kept. This replaces the explicit opt-in. The rule against sexual questions in onboarding, and the rule about notifications and other prominent surfaces, stay.

Sexual-activity logging is an optional section that users explicitly enable through a clearly named setting. Confirmed by the user on 2026-12-20.

The default experience remains focused on period preparedness. Do not ask sexual questions during onboarding. Enabling the section makes logging tools available; it does not automatically authorize exposing intimate details in notifications or other prominent surfaces. Disabling behavior was subsequently resolved in Q15. Other visibility rules and the exact data-deletion flow remain unresolved.

### Q15: Disabling sexual-activity logging

Disabling the sexual-activity section hides its tools and entries while preserving existing records. Re-enabling restores access to that history. Confirmed by the user on 2026-12-20.

Record deletion is a separate, clearly named action. The disable setting must explain that existing entries will be kept, so users do not mistake hiding for deletion. This decision does not settle storage location, backups, retention after account deletion, exports, or the exact deletion flow.

### Q16: Sexual-activity calendar visibility

When sexual-activity logging is enabled, the calendar shows a discreet marker on days with one or more encounters. Encounter details are revealed after opening that day. Confirmed by the user on 2026-12-20.

Calendar markers must not expose orgasm or protection details. The user accepted that even a discreet marker reveals an entry's existence. This visibility requires the section to be enabled; Q15 still requires hiding its entries when disabled. Exact iconography, day-detail presentation, home-screen visibility, and notification content remain unresolved.

### Q17: Home-screen hierarchy

The home screen primarily answers "Where am I with my period?" and provides one obvious logging action. Confirmed by the user on 2026-12-20.

Show the relevant period status or next-period estimate and support quickly recording a start or updating an entry. Fertility information remains accessible as secondary detail rather than competing for the main focus. Sexual-activity details stay in calendar and encounter views. Exact state-dependent content, prediction eligibility, wording, navigation, and visual composition remain unresolved. Unknown period ends must retain Q4 semantics; home status must not silently assert continued bleeding.

### Q18: Initial period history

Onboarding asks for the most recent period start date if known, and permits skipping that question. Users can add previous periods later through the calendar. Confirmed by the user on 2026-12-20.

Do not require remembering several cycles or completing a long questionnaire to enter the app. If the date is unknown, provide a useful empty state and an easy path to record the next period. Do not invent dates or show personalized forecasts before enough suitable information exists. What constitutes enough suitable information remains a research and validation gate, not an algorithm settled by this answer. Q19 subsequently establishes email-allowlisted access. Any separate fertility applicability checks remain unresolved.

### Q19: Gated access and proposed local-data reminders

Access is restricted to an allowlist of email addresses, initially expected to contain approximately two users. The user rejected the account-free recommendation. Confirmed by the user on 2026-12-20.

The product and its data model must meet production-quality expectations despite the small initial audience. The initial allowlist size is not a hardcoded domain limit. Sign-in/authentication and server authorization details remain unresolved.

Proposed by the user, not yet a final architecture decision: keep health data on the user's device while sending reminders from a server. An email address may serve access identity; whether reminders use push, email, or another channel remains unresolved. Server scheduling metadata, offline behavior, backup/recovery, and cross-device needs must be clarified before choosing persistence and reminder architecture. Email-based sign-in alone must not imply recovery of local health history.

### Q20: Reminder channel

Phone notifications from the installed PWA are the primary reminder channel. Confirmed by the user on 2026-12-20.

The allowlisted email identifies who can sign in; email health reminders are not included by this answer. Notification permission, installation requirements, delivery limits, scheduling metadata, reminder types, sensitive text, and behavior when permission is unavailable remain unresolved. Research completed in [PWA reminders and local-data findings](pwa-reminders-and-local-data-research.md). The user has validated iOS PWA delivery as reliable enough for the intended use; do not reopen that feasibility question.

### Platform steering after Q20: FCM, Cloudflare, and encryption

The user intends to use Firebase Cloud Messaging (FCM) and Cloudflare for the server/reminder setup. Recorded on 2026-12-20 as user-selected platform direction; exact services and integration remain unresolved. The user subsequently confirmed that PWA delivery on iOS has already been proven reliable enough for the intended use. Accept this as user-provided validation; do not reopen general iOS PWA delivery feasibility as a blocker. This is not a universal delivery guarantee. Remaining work concerns product reminder behavior and the server data boundary.

The user proposed encrypting data for security. Encryption scope, the data it protects, key ownership, server readability, and recovery behavior are unresolved. Do not equate transport encryption, encryption at rest, and end-to-end encryption. Use established implementations when implementation begins; no custom cryptographic scheme is part of discovery.

Local health history, server reminder metadata, and any future remote backup are separate data scopes. FCM and Cloudflare selection does not settle which health data may leave the device, nor does it approve a backup or synchronization architecture.

### Reminder-content steering after Q20: cycle-phase nudges

The user wants reminders related to approaching menstrual-cycle phases, with a supportive, encouraging tone inspired by other apps. Recorded on 2026-12-20.

The user's example of feeling great or "keep crushing it" illustrates the desired encouragement, not approved medical copy or a confirmed phase-to-mood rule. Exact phase terminology, inferred-phase semantics, applicability, opt-in settings, frequency, content personalization, and notification visibility remain unresolved. Do not infer emotional state, energy, or productivity from a calendar-estimated phase as an established fact.

Domain/content research completed in [cycle-phase reminder findings](cycle-phase-reminders-research.md). Its recommendations remain proposals unless explicitly confirmed in Q21 or later decisions. Q22 subsequently permits minimal server-held reminder delivery/schedule data while full health records remain local for reminder purposes. Exact scheduling metadata must account for the reminder types chosen.

### Q21: Phase-reminder tone and uncertainty

Phase-based reminders are optional, supportive check-ins that acknowledge estimated timing without predicting how the user will feel. Confirmed by the user on 2026-12-20.

Encouragement must not assert that a phase makes the user energetic, productive, low, or tired. The discussion example, "You may be approaching your luteal phase. Take things at your own pace," illustrates the approach; it is not finalized copy. Exact phase presentation, applicability, reminder frequency, and lock-screen content remain unresolved. Do not require daily logging as a condition of receiving optional supportive reminders.

### Q22: Minimal server data for reminders

For reminder purposes, the server may retain the device's messaging destination and upcoming reminder schedule while full period, symptom, and sexual-activity records remain on-device. Confirmed by the user on 2026-12-20.

Minimize server-held data to what is needed for reminder delivery. The user accepted that schedule metadata is still sensitive and may reveal cycle patterns. Client-computed reminder instructions are a proposed implementation approach, not a final schema. The exact metadata, update/cancellation behavior, retention, and association with identity remain unresolved. Backup and recovery are separate decisions; this answer does not approve uploading full health history.

The user additionally requires secure handling of server-held metadata and local health records. Specific access controls, encryption scope, key handling, local-device protections, and recovery behavior remain unresolved. Treat security as a requirement, not a guarantee supplied merely by selecting FCM, Cloudflare, encryption, or email allowlisting. Resolve product privacy and recovery outcomes before selecting implementation controls.

### Q23: Automatic cloud backup and recovery excluded from MVP

Automatic cloud backup and recovery are out of scope for the MVP. Confirmed by the user on 2026-12-20 after discussing the additional storage, access control, key/recovery decisions, restoration compatibility, failure handling, and validation work.

This is a deliberate scope boundary, not a claim that local data is automatically recoverable. Without a usable backup, losing the device or clearing browser data can permanently lose local health history. Email sign-in and server reminder metadata cannot reconstruct those records. Q23 itself does not include or exclude manual export/import; it was subsequently included in Q24. Automatic cross-device synchronization was subsequently excluded in Q28.

### Q24: Manual export/import included in MVP

The MVP includes manual export/import so users can save a backup file and restore it themselves. Confirmed by the user on 2026-12-20.

This is a user-managed recovery path, not automatic cloud backup. Recovery depends on having saved a usable backup. Exported files require secure handling, and import requires validation. Q25 subsequently establishes password-encrypted files. Q26 subsequently establishes inclusion of all health history, and Q27 establishes replacement without merge plus failure preservation. Compatibility and detailed validation remain unresolved; do not assume a plaintext format or an unreviewed import can overwrite existing records.

### Q25: Password-protected manual backups

Manual backup files are encrypted with a separate password chosen by the user and required when restoring. Confirmed by the user on 2026-12-20.

A backup must remain private wherever the user saves it and be restorable independently of an existing app installation. The app cannot recover the backup if its password is forgotten; explain this clearly when exporting. Email access does not recover this backup password. This is an agreed confidentiality/recovery outcome, not a selection of cryptographic algorithms, file format, key derivation, password rules, or implementation libraries. Use established secure implementations when those choices are made.

### Q26: Complete health-history backups

Manual backups include all recorded health data, including sexual-activity entries hidden because the section is disabled. Confirmed by the user on 2026-12-20.

Disabling the section hides records without deleting them; export must not silently omit those retained records and cause loss on restoration. The export screen must clearly explain what is included. The separate backup password protects the file under Q25. Inclusion of preferences and the treatment of identity/device-specific configuration remain unresolved; credentials and messaging destinations must not be assumed portable health records.

### Q27: Restore by replacement, without merge

For the MVP, importing a backup replaces current local health history rather than merging histories. Confirmed by the user on 2026-12-20.

Before replacement, show the backup date and a summary, explain that newer local entries will be replaced, and offer to export current history first. Replacement requires explicit confirmation. Failed imports must leave existing records untouched. History merging is outside the MVP restore behavior. Validation, supported backup versions, device-specific configuration, and server reminder rescheduling remain implementation/behavior details to resolve before specification.

### Q28: Privacy-first single-device scope

The MVP is a privacy-first, single-device app. Automatic synchronization between devices is out of scope. Confirmed by the user on 2026-12-20.

Manual backup/restore is the supported way to move health history to another device. Signing in elsewhere grants app access but does not automatically retrieve health history. Separate local copies do not remain synchronized. This establishes intended use, not a selected device-binding or session-enforcement mechanism. Reminder destination replacement and retirement of a previous device remain unresolved.

### Q29: User-controlled notification detail

Users can manage a notification-detail setting that determines whether reminders display details or generic text. Confirmed by the user on 2026-12-20, refining the initial generic-text recommendation.

Generic notifications can direct the user into the app for phase-specific content. Detailed notifications can expose the reminder's cycle-related information according to the user's setting. This is not permission to include sexual-activity, orgasm, or protection details; those notification boundaries remain unresolved. Q70 subsequently establishes generic text as the default. Exact detailed content and behavior when a queued reminder predates a setting change remain engineering/validation details.

Generic/discreet text by default, with detailed text explicitly enabled, was confirmed subsequently in Q70.

### Q30: Occasional phase reminders

Phase reminders are occasional messages around estimated phase changes rather than daily notifications. Confirmed by the user on 2026-12-20.

Users can disable phase reminders entirely. Period-start reminders can be controlled separately. Reminders should support awareness without requiring daily engagement. Exact lead times, eligible transitions, frequency caps, deduplication, and handling of corrected or unavailable estimates remain unresolved. Q70 subsequently confirms generic text as the notification-detail default.

### Q31: Hormonal contraception and prediction applicability

For the MVP, users taking hormonal contraception retain logging and history, while natural-cycle phase and fertility estimates are paused. Phase reminders pause alongside those estimates. Confirmed by the user on 2026-12-20.

This is a conservative product boundary pending method-specific validation, not a claim that every hormonal method suppresses ovulation. Users can still record periods, spotting, symptoms, and sexual encounters. The setting/change flow, resumption eligibility after stopping contraception, treatment of period-start forecasts/reminders in this context, and handling of old schedules remain unresolved. Encounter-level method reports and a user's ongoing contraception context must not be assumed interchangeable without an explicit rule.

### Q32: User-controlled prediction pause

Users can manually pause all cycle estimates and related reminders while continuing to log and review history. Confirmed by the user on 2026-12-20.

Pausing stops period, ovulation, and fertile-window estimates and their associated reminders without deleting data or requiring a reason. Resuming uses available information only when it meets the applicable eligibility rules; it does not automatically revalidate old forecasts. Exact pause/resume interaction, server schedule cancellation, offline changes, and eligibility validation remain unresolved.

### Q33: Optional daily observation starter set

The MVP's optional daily logging starter set includes flow, cramps/pain, headache, bloating, breast tenderness, mood, and energy. Confirmed by the user on 2026-12-20.

These observations are attached to a calendar day and are not required for core value. Exact labels, intensity options, multiple entries versus daily summaries, and interaction details remain unresolved. Missing observations remain unknown under Q3.

The user additionally requested research into discharge logging, referencing Flo. Discharge logging and its exact fields were initially unresolved; subsequently approved with explicit rules in Q34. Research completed: [discharge logging findings](discharge-logging-research.md). Flo educational headings are documented, but its full current selectable controls remain unverified. Proposed MVP addition: optional daily observational discharge logging, initially focused on texture, distinct from spotting/period entries and without automatic fertility or diagnostic interpretation. Q34 subsequently confirms the addition and records the user's exact field and selection rules.

### Q34: Discharge logging approved with explicit rules

The user approved optional daily discharge logging and refined its rules on 2026-12-20:

- Supported descriptions: Sticky, Creamy, Watery, Stretchy/egg-white-like, None noticed, and Not sure.
- Multiple texture descriptions may be selected for the same calendar day.
- None noticed and Not sure are exclusive choices: neither may coexist with a texture selection or with each other.
- An empty selection means not recorded; it does not mean no discharge.
- Spotting remains a separate observation and may coexist with discharge entries.
- Historical discharge entries may be edited or removed.
- Discharge observations must not automatically influence fertility predictions, confirm ovulation, or imply a medical diagnosis in the MVP.
- Keep the logging interaction simple. Quantities, colors, odors, and clinical classifications are outside the MVP's discharge log.

Selection examples: Sticky + Creamy is valid; None noticed alone and Not sure alone are valid. None noticed + Watery, Not sure + Sticky, and None noticed + Not sure are invalid. Clearing every selection returns the day to not recorded; it must not create a negative observation. Exact selection-control behavior should enforce these rules without additional logging steps.

### Q35: Physical symptom presence and optional intensity

Physical symptoms can be logged with one tap to record presence, with optional Mild, Moderate, or Severe intensity. Confirmed by the user on 2026-12-20.

For example, selecting Headache without an intensity means headache reported, intensity unspecified. Never assign a default severity when none was selected. Optional intensity must not add required steps to the presence-only path. Mood, energy, and flow use their own appropriate choices; these choices remain unresolved. These are user-reported intensity labels, not diagnostic thresholds.

### Q36: Daily mood choices

Mood logging allows multiple selections per calendar day from Happy, Calm, Neutral, Irritable, Anxious, and Sad. Confirmed by the user on 2026-12-20.

Multiple selections accommodate different feelings within a day without requiring timestamps or repeated entries. Labels describe the user's own feelings and do not assign a diagnosis. An empty field means not recorded; Neutral is an explicit choice, not a substitute for missing information. This decision does not introduce a mood intensity scale or a single computed mood score.

### Q37: Daily energy choice

Energy is one optional daily choice: Low, Usual, or High, relative to the user's own typical energy. Confirmed by the user on 2026-12-20.

The choice records an overall daily impression without a numeric score or multiple required check-ins. An empty field means not recorded. Do not infer energy from mood entries or estimated cycle phases. This is a subjective observation, not a measured energy level.

### Q38: Daily flow choice

Flow logging is one optional daily choice: Light, Medium, or Heavy. Spotting remains a separate observation. Confirmed by the user on 2026-12-20.

Labels record the user's overall impression without requiring blood-volume estimates or product counts. No selection means flow not recorded. Do not automatically classify these personal observations as medically normal or abnormal. How a flow entry relates to an unrecorded period and explicitly interrupted bleeding remains unresolved; this answer does not authorize silently creating period boundaries from a flow selection.

### Q39: Descriptive insights and concise product copy

MVP insights focus on concise, descriptive summaries of the user's own recorded history. Confirmed by the user on 2026-12-20, with an explicit product-wide copy requirement: avoid secondary descriptions that add no value; let clear layout and labels carry meaning. Copy must be polished, easy to understand, and economical.

Initial insight direction: period history, recorded start-to-start intervals, known period durations, and reviewing symptoms alongside dates. Missing end dates remain incomplete and do not contribute invented durations. Sparse logs must not produce confident claims about causes or recurring patterns.

The example sentence discussed in Q39 is illustrative, not required interface copy. Prefer a clearly labeled value or compact visualization when that communicates the same information. Additional explanation should resolve a real ambiguity, uncertainty, consequence, or decision; do not add repeated helper text, decorative descriptions, or explanatory subtitles merely to fill a layout. Required meaning may also be carried by accessible labels and contextual detail; concise visible copy must remain understandable and accessible.

Exact insight layout, summary eligibility, missing-data presentation, and optional deeper detail remain unresolved.

### Q40: Main navigation

The main navigation has three destinations: Today, Calendar, and Insights, presented in a bottom navigation bar. Settings is accessible through a separate button. Confirmed by the user on 2026-12-20.

Today contains period status and quick logging. Calendar contains dated entries, history, and corrections. Insights contains compact personal summaries. Exact labels beyond the agreed destination names, icons, state-specific layout, and detailed navigation interactions remain unresolved.

### Q41: Prediction hierarchy, styling, and possible-start headline

Proposed leading with a next-period start window, such as "Expected Dec 24–28." The user requested visual competitor research before choosing. The user subsequently confirmed Flo's strong information hierarchy, Apple's clear recorded-versus-predicted styling, and concise uncertainty wording on 2026-12-20. After clarifying tone, the user approved a possible-start-window headline in the form "Your period may start December 24–28."

Completed [official visual comparison](prediction-display-examples.md) with inspected Flo, Simple Design P.C., Clue, and Apple examples. These show countdowns, point dates, and calendar predictions, but do not establish an explicit uncertainty interval for possible period onset. A predicted run of bleeding days is not the same concept as a possible-start interval. Do not treat competitor displays as evidence of prediction accuracy or statistical calibration. The visual principles and possible-start-window headline are confirmed. The example dates are illustrative, not an algorithm or fixed margin. The prediction method must support the presented window meaningfully; eligibility, calibration, unavailable-state details, and behavior after the window passes remain unresolved. Exact palette, shapes, and composition are not approved by reference to those principles.

Copy clarification confirmed by the user: "very little copy" means natural, polished language without filler, not clipped or robotic dashboard labels. Prefer conversational phrasing such as "Your period may start December 24–28" over "Period expected · Dec 24–28." Apply this product-wide alongside Q39; explanation remains appropriate when it adds meaning.

### Q42: Estimated start window passed without a new entry

When the estimated start window passes without a new period entry, Today offers an optional "Has your period started?" check-in with actions such as "Log period" and "Not yet." Confirmed by the user on 2026-12-20.

No new entry alone establishes neither an unrecorded start nor a period that has not begun. Retain the original estimate as a past estimate; do not silently move it forward every day. Answering is optional, consistent with low-engagement use. "Not yet" reports the user's state at the time of answering, not an indefinitely valid absence of a period. Exact repeat behavior, later forecast recalculation, and related reminder handling remain unresolved. This decision concerns Today; it does not authorize additional push notifications.

### Q43: Explicitly incomplete period history

Users can mark a gap in period history as incomplete even when they cannot remember missing period dates. Confirmed by the user on 2026-12-20.

Preserve known entries, mark the gap as incomplete, and do not treat the entire interval as a confirmed cycle length in insights or prediction learning. Do not invent a missing period or require guessed dates. Example: the user remembers a period between two recorded starts but cannot date it. Exact gap boundaries, later resolution, and presentation remain unresolved; no automatic threshold for declaring a gap incomplete is approved here.

### Q44: Offline local tracking

After an approved user signs in and sets up the app, viewing, logging, and editing local history work offline. Confirmed by the user on 2026-12-20.

Initial sign-in requires internet access. Changes affecting server reminders reach the server after reconnection, and the app must clearly indicate pending reminder updates. This does not promise new push delivery without connectivity or immediate cancellation of a remote schedule while offline. Local unlock behavior, session/allowlist revocation semantics, queued-update reconciliation, and stale-reminder policy remain unresolved.

### Q45: Opt-in privacy lock — superseded

Status: superseded by the reassessment after Q47 below. This section records an earlier decision, not active MVP scope.

The app supports an optional privacy lock. It is opt-in and must not be enabled by default. Confirmed by the user on 2026-12-20, explicitly correcting the proposed default-on behavior.

When enabled, the intended outcome is an unlock after inactivity before health data is visible. Offline use must remain compatible with Q44; do not assume a fresh email sign-in is needed on each return. The user explicitly requested further discussion of supported unlock methods before selecting one.

App password/passphrase, PIN, and device authentication are research candidates, not approved methods. Distinguish interface locking from protection of stored health data. No biometric-only, passkey-encryption, native secure-storage, offline-unlock, or recovery guarantee is approved merely by naming a method. Exact mechanism, inactivity timeout, activation/change/disable behavior, recovery, and platform validation remain open. Research completed: [local unlock options](local-unlock-options-research.md). Q46 subsequently selects an app password/passphrase plus optional device unlock where validated and excludes a separate app PIN from the MVP. WebAuthn user verification and encryption of persisted content are distinct capabilities. Device-authenticated offline encrypted unlock remains subject to targeted validation; Q46 selects the intended experience without settling implementation.

### Q46: App password with optional device unlock — superseded

Status: superseded by the reassessment after Q47 below. These unlock methods are no longer in MVP scope.

For the opt-in privacy lock, support an app password/passphrase as the baseline and optional device unlock where validated. A separate app PIN is out of scope for the MVP. Confirmed by the user on 2026-12-20.

The intended local unlock must support offline use under Q44. Device unlock uses the platform's available verification experience; do not promise a biometric-only method. Browser/device support for offline encrypted unlock is a technical validation gate, separate from the user's already accepted iOS push delivery. An ordinary successful passkey authentication must not be treated as proof of encrypted local storage.

This selects the intended user-facing methods, not a cryptographic protocol, credential provider, or storage/key-management implementation. Local-lock password recovery, password/device-unlock changes, removal of the lock, timeout, and fallback when device unlock is unavailable remain unresolved. Backup password semantics remain governed separately by Q25.

### Reassessment after Q47: App privacy lock excluded from MVP

The user reconsidered the feature and decided that a separate app privacy lock is not needed for the MVP on 2026-12-20. This supersedes Q45 and Q46: app-password unlock, device unlock, lock timeout/settings, and associated local-unlock credential/recovery flows are out of scope for the MVP. The Q47 recovery recommendation was not accepted and does not establish an active server-key or recovery policy.

Email-allowlisted access, offline local tracking, minimal server reminder metadata, and secure handling of both server metadata and local records remain required. Password-encrypted manual backups and their separate backup-password rules remain in scope under Q24–Q27; removing the local app lock does not remove backup-file encryption.

Production security requirements remain active. Exact local storage protections and signed-in/offline/sign-out behavior must still be resolved. Do not describe email allowlisting as encryption of local records or imply a dedicated local privacy lock exists in the MVP. Retain [local unlock research](local-unlock-options-research.md) as future reference, not an implementation requirement.

### Q48: Delete tracking data, preserve approved access

Provide a "Delete tracking data" action that clears local health history and removes server reminder records while preserving the user's approved app access. Confirmed by the user on 2026-12-20.

The email allowlist is not changed by this tracking-data reset. Server deletion requires a connection. Separately saved manual backup files remain under the user's control and are not erased by the app reset. Exact confirmation, handling of an offline request, completion status, associated preferences/device messaging registrations, and failure/retry behavior remain unresolved. Do not claim server records were removed before deletion is confirmed.

### Q49: Offline tracking-data deletion

If tracking-data deletion is requested offline, erase local history immediately and keep server reminder deletion pending until the app reconnects. Confirmed by the user on 2026-12-20.

Do not require internet access to erase local health records. Clearly show the outstanding server deletion and confirm completion only after server confirmation. Before proceeding, explain that previously scheduled reminders may still arrive until server deletion completes. Exact durable pending-request handling, retry behavior, and interaction with later data entry or sign-out remain unresolved; do not imply an offline request immediately cancels remote reminders.

### Q50: Sign out without deleting history

Signing out preserves local history, but displaying it again requires an online sign-in with the same approved email. Confirmed by the user on 2026-12-20.

A different approved email must not gain access to another user's local records. "Delete tracking data" remains the explicit erasure action. This is an app access and user-isolation requirement, not a claim that signed-out browser storage has a separate encryption unlock. It does not restore the deferred app privacy lock. Q51 subsequently pauses reminders while signed out. Handling of pending deletion and the exact session/local-storage protection implementation remain unresolved.

### Q51: Pause reminders while signed out

Signing out pauses reminders until the same user signs back in. Confirmed by the user on 2026-12-20.

Preserve history and reminder preferences. Signing back in can resume existing reminder preferences once the schedule is updated and applicable estimates remain eligible. Offline sign-out cannot immediately stop server-scheduled reminders; communicate the pending change clearly. Exact cancellation acknowledgement, in-flight reminder behavior, pending-update durability, and schedule freshness remain unresolved. Do not equate preserving preferences with delivering reminders while signed out.

### Q52: Approved visual principles, not a finalized design system

The user approved and refined the visual direction on 2026-12-20:

- Warm neutral surfaces with a restrained rose/coral accent.
- Strong, readable typography with clear information hierarchy.
- Generous spacing and sufficient visual breathing room.
- Soft, organic shapes and subtle illustrations where appropriate.
- A prominent focal point on each screen.
- A mature, comforting aesthetic; avoid an overly feminine, childish, or clinical appearance.
- Accessible contrast and clearly distinguishable interactive elements.
- Distinct treatments for recorded observations, predictions, and uncertain information. Never rely on color alone to communicate those differences.
- Subtle, purposeful animations that reinforce interactions without distractions.

Emotional/product direction: a private wellness companion, not a medical dashboard or a generic card-heavy SaaS interface. These are approved principles, not a finalized design system. Explore exact colors, typography, illustration styles, motion, and component treatments through visual concepts before committing. Q39/Q41 require polished, natural language without filler, not robotic brevity.

Discovery does not implement the app or finalize component/design tokens. Visual concepts should eventually demonstrate the principles in context, including incomplete and uncertain states, rather than treating a palette alone as validation.

### Q53: Autosave routine daily observations

Daily observations save automatically as selections change, with clear feedback and an easy undo. Confirmed by the user on 2026-12-20.

Closing the logging view must not discard successfully recorded observations. Keep the selected calendar date obvious, especially during historical edits. Feedback must reflect whether a local save actually succeeded. This decision applies to routine daily observations and does not replace explicit confirmation for full-history restoration or determine destructive-action confirmation flows. Exact undo scope/duration, write-failure presentation, and logging-view composition remain unresolved.

### Q54: English-first interface

The MVP interface uses English initially. Confirmed by the user on 2026-12-20.

Apply the approved natural, polished, economical tone consistently to English labels, health terminology, onboarding, reminders, and error states. Turkish and multilingual UI are not part of the initial language scope. Locale/date-format preference and timezone semantics remain separate questions; English interface language does not itself select a geographic locale or timezone.

### Q55: Period-history-only forecast inputs

For the MVP, forecasts use period-date history. Symptoms, mood, energy, discharge, and sexual-activity observations remain descriptive and must not silently change estimated period, ovulation, or fertile-window dates. Confirmed by the user on 2026-12-20.

Contraception context, incomplete-history markers, and manual prediction pause still govern eligibility. Optional daily logging is not required for forecasting value. This decision selects the input boundary, not a prediction algorithm, minimum-history threshold, fixed window margin, or accuracy claim. Prediction evidence and validation research completed in [period-history prediction validation](period-history-prediction-validation-research.md). Published date-only forecasting studies support investigating candidate methods but do not validate this app, cold-start behavior, or every target user. Period-onset-window and fertility estimates need separate evidence and evaluation. Minimum-history eligibility, interval calibration, variable-cycle performance, contraception resumption, dataset access, and fertility validation remain explicit unresolved gates. No algorithm, threshold, accuracy promise, or new clinical rule has been selected.

### Q56: Travel, local reminder time, and historical dates

Reminder times follow the device's current local time when travelling. Existing health entries remain attached to their recorded calendar dates. Confirmed by the user on 2026-12-20.

Example: a reminder set for 9 a.m. remains at 9 a.m. locally once the schedule is updated. The server can adjust only after the app detects the timezone change and sends an update; until then the previous schedule may apply. Do not shift historical period, daily-observation, or encounter dates solely because the device timezone changes. Daylight-saving transitions, duplicate/skipped clock times, timezone-change detection, and exact pending-update handling remain engineering/validation details to resolve without inventing historical dates.

### Q57: Specialized life-stage programs excluded

Dedicated pregnancy, postpartum, and perimenopause programs are out of scope for the MVP, including specialized timelines, coaching, and tracking modes. Confirmed by the user on 2026-12-20.

This excludes specialized product programs, not people from using the general log. General observation recording and manual prediction pause remain available. It does not establish that forecasts apply to these circumstances: applicability still requires explicit eligibility rules and validation. No dedicated life-stage mode or tailored prediction claim may be inferred from general logging support.

### Q58: User-controlled grouping of interrupted bleeding

If bleeding pauses and returns, the user decides whether it belongs to the same period or a separate recorded period. Confirmed by the user on 2026-12-20.

Preserve the user's chosen boundaries and allow corrections. Do not automatically split periods using an invented cutoff. Example: bleeding on days 1–3, none on day 4, and bleeding on day 5 does not by itself select a grouping. A recorded period's inclusive calendar span does not assert bleeding occurred on every enclosed day. Existing optional daily flow entries remain separate from period boundaries. Q59 subsequently adds the explicit No flow daily choice.

### Q59: Explicit no-flow observation

Daily flow also offers "No flow" as an explicit answer, distinct from leaving flow unrecorded. Confirmed by the user on 2026-12-20. This extends Q38's single daily choice to No flow, Light, Medium, or Heavy.

"No flow" refers to period flow, so spotting may still be recorded separately. It can record a known interruption without requiring daily logging. Selecting it must not automatically end or split a period; boundaries remain under user control. An empty flow field remains unknown/not recorded, not No flow.

### Q60: Replace reminder destination on device transfer

Enabling reminders on a replacement device switches delivery away from the previous device after a clear confirmation. The server sends reminders only to the newly selected device. Confirmed by the user on 2026-12-20.

This enforces the single-device reminder-delivery scope and avoids intended duplicate delivery. It changes reminder routing only: transferring health history still requires manual backup/restore, and switching delivery does not erase records from the old device. Exact handover acknowledgement, retry handling, in-flight notifications, and sign-in/session behavior remain implementation details; do not claim remote erasure or history synchronization.

### Q61: Tracking exclusions

The MVP has no advertising trackers, third-party product analytics, or session replay. Explicitly confirmed by the user on 2026-12-20.

FCM and Cloudflare remain the chosen infrastructure. This exclusion concerns additional advertising/product tracking and recording of user sessions; it does not remove the services already selected for access/reminder delivery. Proposed operational-diagnostics scope: minimal failure information without health-log contents, subject to secure handling and data minimization. The user's reply explicitly confirms the tracking exclusions; exact diagnostics fields, retention, and implementation remain unresolved and must not be treated as permission to upload health logs. Final review feedback subsequently makes exclusion of all recorded or derived health information from logs, error/crash reports, analytics, and tracking an explicit mandatory requirement; only non-health diagnostics details remain engineering choices.

### Q62: Explicit ongoing contraception context

Ongoing hormonal-contraception status is an explicit setting, separate from methods reported for individual sexual encounters. Confirmed by the user on 2026-12-20.

Users deliberately update their ongoing status in Settings. Recording a method such as the pill for a historical encounter must not silently change current contraception context or pause forecasts. Encounter methods remain reports about that encounter; ongoing context governs the contraception-related prediction pause. Exact method vocabulary and eligibility/resumption handling remain research/engineering details; treatment of period forecasts during hormonal contraception still needs scope clarification under Q31.

### Q63: Pause every natural-cycle forecast during hormonal contraception

Active hormonal contraception pauses next-period forecasts as well as phase and fertility estimates. Confirmed by the user on 2026-12-20, resolving the period-forecast ambiguity in Q31.

Logging and history remain available. Forecasting bleeding around specific contraception schedules is outside the MVP. This is a conservative product applicability rule, not a statement that all hormonal methods affect ovulation identically. Exact context-change and resumption eligibility remain validation gates.

### Discovery extension: agent engineering and enforceable codebase standards

The user additionally requests production-quality codebase standards and AI-agent workflows, using the sibling `meddies` project and the sibling `liftlog` project as read-only references. Cover reusable skills for triage, implementation, design, and related work; tooling/lint/CI enforcement; clear structure; and efficient context/token use. Research published agent-development practices, including relevant primary work by Lauren Tan and Kent C. Dodds.

This is an extension of discovery, not authorization to scaffold, implement the app, install tooling, edit reference repositories, create issues, or finalize a specification. Stack-specific tool selections must follow actual platform/framework needs. Research findings are recommendations until accepted, and existing project instructions continue to apply. Completed initial research: [reference repository workflows](reference-agent-workflows.md) and [published agent engineering practices](agent-engineering-practices-research.md). Both distinguish runnable enforcement from prose guidance and contain recommendations, not approved tooling/configuration. The repository currently has no application package, lint/type configuration, or CI workflow to enforce such rules; no tooling was installed during discovery.

The earlier estimate of remaining questions concerned product scope. Engineering-governance discovery added a bounded separate topic. After Q69, only reminder defaults remain for user decision before a consolidated review; routine engineering choices should be resolved from requirements and research, with technical uncertainty recorded as validation gates rather than more micro-confirmations.

### Q64: Mandatory quality gates; no silent weakening

Passing agreed quality gates is mandatory before integration. Agents must not weaken checks simply to make a change pass. A legitimate guardrail change must be explicitly scoped, justified, and reviewed. Confirmed by the user on 2026-12-20.

This approves the enforcement policy, not a specific framework, tool list/version, test coverage percentage, branch configuration, human-review requirement for every change, or direct-to-main workflow. Tool selection, exact checks, and merge autonomy remain unresolved. Candidate mechanisms and skill workflows are documented in the engineering research notes.

The user additionally proposed a near-total ban on code comments, allowing comments only when absolutely necessary, referencing Lauren Tan. Q65 subsequently approves a default-no-comments policy with narrow exceptions and no numeric quota.

### Q65: No code comments by default

Adopt a default-no-code-comments policy with narrow exceptions. Confirmed by the user on 2026-12-20.

- Names, types, structure, and meaningful tests should carry code meaning.
- Permit required legal/tool metadata and rare essential non-obvious constraints the code cannot adequately express, such as a documented browser limitation.
- Disallow narration, routine function docblocks, commented-out code, and comments excusing an unresolved design problem.
- Enforce mechanically detectable cases through tooling; assess necessity of exceptions in review. A comment/directive that weakens a quality gate still follows Q64's scoped, justified, reviewed-change rule.
- Do not use a percentage quota. Necessary user/product documentation, the canonical glossary, and qualifying ADRs are separate from the code-comment restriction.

Exact lint implementation and exception syntax remain unselected. This does not establish a requirement for a human approval round for every comment or create a broad waiver mechanism for agents.

### Q66: Autonomous routine integration within approved scope

Agents may integrate routine work autonomously once it meets approved scope, required checks, and review requirements. Confirmed by the user on 2026-12-20.

Review new product decisions and high-impact designs before implementation, including changes to privacy boundaries, prediction semantics, and destructive data migrations. Once direction is approved, agents should carry implementation through verification without repeatedly seeking the same permission. The integration mechanism must enforce agreed gates; Q64 forbids silent weakening. Exact branch/PR/shipping mechanism and risk-appropriate review procedure remain unselected. This policy does not require human approval of every routine implementation step and does not import the reference repositories' bypass/direct-to-main mechanisms by default.

This discovery session still does not implement, scaffold, create issues, or configure repository settings. Skills, context routing, tooling choices, and verification entry points will be developed from the recorded requirements and selected stack; routine engineering details should not become a long series of user confirmation questions.

### Q67: Initial installed-iPhone-PWA support

The MVP's initial supported platform is the installed iPhone Home Screen PWA, with Android support deferred. Confirmed by the user on 2026-12-20, explicitly referencing Meddies' platform focus.

Acceptance should target the installed iPhone experience, with standard accessible web foundations. The user's iOS push-delivery feasibility evidence remains accepted. This does not import Meddies' full stack, exact device dimensions, architecture, tooling, shipping bypasses, or unrelated native features. Minimum iOS/browser versions and representative device coverage are engineering support/validation decisions to document based on selected dependencies, not invented by this answer.

### Q68: Fertility and phase estimates remain required MVP scope

The user rejected deferring ovulation, fertile-window, and phase estimates from the MVP. Include them in the MVP alongside the core tracker. Confirmed by the user on 2026-12-20.

Rationale: PWA deployment is under the user's control without an app-store release dependency, so the user can release updates whenever desired. Do not remove these planned features or redefine the MVP to omit them without a new scope decision. Their evidence review, applicability rules, honest uncertainty, unavailable states, and functional validation are part of MVP delivery. The user did not waive Q64 quality gates or authorize invented algorithms/medical claims. This does not promise an estimate for every user or data state; Q18/Q31/Q32/Q55 and prediction-validation gates still apply. The [prediction approach decision of 2026-12-21](#prediction-approach-cited-calendar-estimates) later replaced dataset validation with cited calendar methods; it keeps this scope.

### Q69: Same-account backup restoration

Restoring a backup requires online sign-in with the same approved email that created it, plus the separate backup password. Confirmed by the user on 2026-12-20.

Restoration can occur on a replacement device. Keep user histories separate and reduce accidental restoration into the wrong account. Changing the account email requires a future explicit transfer policy; do not silently treat backups as interchangeable between approved accounts. This is an ownership/access requirement, not a selected backup format or identity-verification implementation.

### Q70: Reminder opt-in and discreet defaults

Reminders start disabled. When enabled, generic notification text is the default. Confirmed by the user on 2026-12-20.

Enabling reminders lets users choose period reminders and/or phase reminders plus a local delivery time. Detailed notification text is a separate opt-in setting. Phase reminders remain occasional rather than daily under Q30. Do not request permission as if email allowlisting itself were reminder consent. Actual scheduling still requires applicable eligible estimates and delivery setup; no dates are invented when history is insufficient.

This resolves Q29's previously provisional generic-text default. Exact reminder lead times and platform-permission interaction are engineering/UX details to choose and validate against the approved low-friction, privacy, and uncertainty requirements.

## Final review feedback

On 2026-12-20, the user directed incorporation of final requirements in four areas without reopening approved scope: operator non-access and privacy threat model; prediction safety/data sufficiency/regressions; mandatory accessibility; and calendar-date semantics for health records independent of timezone-dependent reminder scheduling.

These are confirmed requirements, not provisional research recommendations. The canonical privacy, prediction, and accessibility requirements are in [engineering standards](engineering-standards.md#mandatory-privacy-boundaries-and-threat-model); calendar-date semantics are in [the current decision digest](README.md#calendar-dates-and-reminder-time). Corresponding failure-mode evidence and unresolved technical choices are in [validation scenarios/gates](validation-scenarios.md).

The operator must have no remote health-history inspection mechanism; health information must stay out of logging/reporting/tracking, third-party scripts must not access sensitive state, backup encryption/decryption stays on-device, and notification metadata requires restricted access and explicit retention. The physical-access limitation of an unlocked device without a separate app lock is explicit; this does not bring the app-lock feature back into scope. No algorithmic threshold, clinical rule, retention duration, accessibility tool, date representation, or final technical stack was selected by these additions.

All earlier approved decisions and supersessions remain in force. The user requested documentation edits and consistency verification only; no application code, tooling configuration, implementation specification, or issues are authorized by this closing task.

## Specification review refinements

On 2026-12-20 the product owner approved the [implementation specification](../spec/README.md) with these decisions. They refine, and do not reopen, earlier answers.

- Approved spec choices: reject overlapping periods with explicit conflict resolution; optional Solo or Partnered encounter classification (refines Q13); undo limited to the most recent change (refines Q53); "Not yet" dismisses the check-in for the current day (refines Q42); period reminder timing and default lead time; phase reminder frequency restrictions (refines Q30); optional backup export before deletion (refines Q48).
- Spotting has three states: Spotting noticed, No spotting noticed, and not recorded, extending the Q7 separation with the same presence/explicit-absence/missing distinction used for No flow (Q59). Logging stays low-friction.
- Insights may show historical averages alongside ranges and counts where statistically meaningful (refines Q39). They are labeled summaries of recorded history, not predictions, and never silently include incomplete or ineligible records (Q4, Q43).
- The protection-method vocabulary was verified against NHS and CDC method lists and approved; omitted remains distinct from No method used, with no effectiveness or pregnancy-likelihood inference (Q11).
- Approved interpretations: a later period does not establish an earlier period's end; unset contraception context does not pause estimates, with output-specific eligibility subject to P1; phase reminder events derive from the defined phase output, not a fixed four-phase model; Delete tracking data preserves approved access while removing server reminder data.

No validation gate was passed by this approval.

## Accessibility scope and primary visual viewport

On 2026-12-20, after specification approval and backlog publication, the product owner set the accessibility scope and the primary visual viewport. This supersedes earlier accessibility-evidence wording where it differs (final review feedback, spec story 111, A11.1 and the U1 gate). It does not reopen other scope.

- Accessibility remains a mandatory implementation responsibility for affected work: semantic HTML and appropriate ARIA; accessible names and labels; logical keyboard navigation and visible focus; sufficient contrast; appropriate form labels, validation and error feedback; appropriate touch target sizes; reduced-motion support; no reliance on color alone for important information. Verify with automated accessibility checks where practical.
- Not required: manual VoiceOver testing, 200% text-scaling validation, dedicated accessibility certification and separate manual real-device accessibility evidence. Story 111 is removed. This removes verification activities only; it is not permission to ignore accessibility fundamentals.
- Primary visual design and verification viewport: iPhone 17 in portrait, 402×874 CSS pixels, in iOS Safari and the installed standalone PWA. These are CSS viewport dimensions, not physical screen pixels. Design reviews, visual concepts, visual screenshots and visual acceptance criteria use it; visual verification needs no device-size matrix. This refines Q67's note that discovery did not fix exact device dimensions.
- The viewport constrains visual design verification only. The W1 supported iOS device/version matrix and its offline durability, storage, update and performance validation are unchanged.
- The Q52 visual direction, visual concept review and general UI quality requirements are unchanged.

## U1 visual direction and remaining spec choices

On 2026-12-22 the product owner approved the U1 visual concepts ([#15](https://github.com/BraveHeart-tex/Bloom/issues/15)), direction A, after comparing three directions. This refines the Q52 principles; it does not change behavior.

- Visual direction: cute, warm and friendly; girlie but polished rather than mature and restrained. Blush grounds, one rose accent, pastel supports, rounded native type, a companion character on Today whose expression follows the screen state and never reacts to logged data, a floating tab bar, sheets for editing and icon tiles for logging. This supersedes Q52's "avoiding an overly feminine" wording.
- Estimates are distinguished by wording ("may start", "Your estimate was") and by dashed day styling, without separate Estimate badges or explanatory lines on Today.
- The four remaining spec choices are approved as recorded in the [specification](../spec/README.md): the gap resolution flow, generic reminder copy, the Insights average minimum and the protection-method grouping presentation.
- Finished frames ([#85](https://github.com/BraveHeart-tex/Bloom/issues/85), approved 2026-12-22) replace #15's drafts as the U1 look without changing the direction. Nunito is the single typeface; three alternatives were shown and declined. The companion is one drawn character with paired brows; its pose follows the screen state, and it also appears on Insights while history is short. Logging and method icons are duotone (tinted fill, rounded stroke) and literal, one meaning each, with no decorative sparkles. Protection methods are icon tiles in their groups instead of pills. UI copy drops middle dots and dashes, with ranges written "December 24 to 28".
- Sign-in, access-removed and sign-out frames ([#253](https://github.com/BraveHeart-tex/Bloom/issues/253), approved 2026-12-24) extend this look, direction C "Headline first" of three compared: the message is the screen's headline, and the companion's pose and a small icon follow the state. The "Continue with Google" button keeps Google's logo, white fill and grey outline, but its label is Nunito. Google's guidelines ask for Google Sans; the product owner chose Nunito instead.
- The Home Screen icon ([#520](https://github.com/BraveHeart-tex/Bloom/issues/520), approved 2026-12-31) is a white flower with a yellow center on rose, from the source artwork `apps/web/lab/520/A-icon.svg`. Its output files are opaque, uncropped square PNGs: the Apple touch icon at 180x180, and manifest icons at 192x192 and 512x512. There is no maskable icon, because Android is not supported. The companion's face and the whole companion were compared and declined.

## Prediction approach: cited calendar estimates

On 2026-12-21 the product owner set how estimates are produced. Bloom offers estimates as suggestions for awareness, as mainstream consumer cycle apps do, not as scientifically validated forecasts. This supersedes the dataset, evaluation and reference-validation requirements in final review feedback, the engineering standards and gate P1 where they differ. Q68 scope is unchanged: all four outputs remain MVP features.

- Each output uses a published calendar method, cited in its policy. No dataset acquisition, temporal held-out evaluation, calibration or ovulation-reference validation is required before enabling it.
- With no usable recorded cycle length, the possible-start window starts from a 28-day cycle; the user's recorded cycle lengths replace it as they exist. Dependent outputs follow from it.
- Kept: every estimate is labelled as an estimate and links a short explanation of how it is calculated, including when the 28-day assumption is in use; fertile-window estimates never imply safe days, contraceptive effectiveness or pregnancy likelihood; ovulation estimates never become confirmation; contraception "Using" and manual pause still pause every output; irregular recorded cycles widen the possible-start window, and ovulation, fertile-window and phase estimates are withheld past a cited variability limit.
- Bloom remains not a contraceptive method, conception-support workflow, pregnancy-risk calculator or diagnostic product.

## Specific predictions

On 2027-01-01 the product owner found the estimates too vague and confusing ([#707](https://github.com/BraveHeart-tex/Bloom/issues/707)) and chose to follow mainstream trackers. This supersedes every earlier record here that shows a range of possible dates, "may start" wording, widening for irregular cycles, or a withheld estimate for an unanswered contraception setting, Q41 and the prediction approach above included.

- The next period, ovulation and the phase change are each one date. The fertile window is 6 days.
- Today counts down to the next period and counts the days it is late. Calendar marks the days of the next 3 expected periods.
- One cycle length drives every estimate: set by the user, then recorded, then 28 days.
- Doubt and method are in the info sheet. Bloom still never claims safe days, pregnancy chances, confirmed ovulation or accuracy.

The lasting rules are in [predictions](../agents/predictions.md). Product documentation read on 2027-01-01, not hands-on checks:

- [Apple Support](https://support.apple.com/en-us/120356): a six-day fertile window, counted back 13 days from the estimated next cycle start, and marked days for the predicted period.
- [Flo Help](https://help.flo.health/hc/en-us/articles/360015313531-Why-is-my-fertile-window-so-short-long): a fertile window of at least seven days, up to 14 with few or variable cycles.
- Clue, from search summaries of its help pages: [ovulation 13 days before the next period](https://support.helloclue.com/hc/en-us/articles/214434406-How-are-my-predictions-and-averages-calculated), [a 7-day fertile window](https://support.helloclue.com/hc/en-us/articles/26992386736925-Why-is-my-fertile-window-overlapping-my-period-or-starting-right-after-it) and ["Your period is X days late"](https://support.helloclue.com/hc/en-us/articles/7955531533844-What-happens-if-I-forget-to-track-my-period).

## Evidence gathered

Reviewed 2026-12-20. Product documentation describes advertised/documented behavior; it is not hands-on verification of the current app. Competitor claims do not establish clinical validity.

- [NHS: menstrual cycle](https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/): a cycle runs from the first day of a period to the day before the next. Period duration and cycle length are different quantities. Ovulation timing varies; do not assume day 14. Calendar estimates do not establish that ovulation occurred.
- [NHS: irregular periods](https://www.nhs.uk/symptoms/irregular-periods/): variability can relate to puberty, approaching menopause, hormonal contraception, pregnancy, and other circumstances. Product eligibility and prediction applicability require explicit discovery; do not turn population ranges into diagnostic rules.
- [NHS: natural family planning](https://www.nhs.uk/contraception/methods-of-contraception/natural-family-planning/): fertility awareness requires instruction and tracking beyond a simple period forecast. The NHS does not officially recommend fertility-tracking apps/devices. Do not infer contraceptive effectiveness from a calendar feature.
- [Flo: logging symptoms](https://help.flo.health/hc/en-us/articles/4406826542740-Logging-your-symptoms): documents a main-screen add action, selecting multiple observations, correcting/deleting entries, and reviewing a selected historical day through the calendar. The article is dated; current exact UI remains unverified.
- [Flo: product tour](https://flo.health/product-tour): describes period/cycle predictions and broader health content. Breadth is not evidence that every feature serves this product's primary job.
- [Flo: Anonymous Mode](https://flo.health/product-tour/anonymous-mode): vendor describes separating identity from health data. This is not synonymous with local-only storage; privacy guarantees must be stated precisely.
- [P.C.: Simple Design Ltd. store listing](https://play.google.com/store/apps/details?id=com.popularapp.periodcalendar&hl=en_US): advertises period/flow/symptom/mood tracking, period and fertility predictions, customizable discreet reminder text, and backup/restore. Fertility and birth-control marketing is not adopted as a medical claim or product requirement.
- [WebKit: Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/): introduced Web Push for Home Screen web apps on iOS/iPadOS 16.4, with permission requested after direct user interaction. Platform eligibility and delivery behavior need target-device validation if reminders matter.
- [WebKit: storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/): default web storage is best effort and can be evicted; persistent storage requests are subject to browser policy. Offline availability does not itself provide backup or recovery.

- [Healthdirect: bleeding between periods](https://www.healthdirect.gov.au/symptoms/bleeding-between-periods), reviewed 2026-12-20: spotting describes very light blood loss, and bleeding can occur between periods. Distinguishing a spotting entry from a period start is a product-model decision; the app should not diagnose its cause.

## Provisional assumptions and recommendations

Not accepted decisions.

- P.C. means Simple Design Ltd.'s Period Calendar Period Tracker; confirm opportunistically if a different reference emerges.
- Q9 establishes optional cycle awareness as the purpose of fertility estimates. Applicability and target reproductive circumstances remain open.
- Q3 and Q4 confirm that missing entries remain unknown and estimates do not become recorded observations. Further observation types and prediction rules remain open.
- Q52 establishes approved visual principles and the private-wellness-companion direction. The [U1 approval](#u1-visual-direction-and-remaining-spec-choices) sets the palette, typography, illustration and component direction; exact tokens and motion remain open. Do not treat observed competitor styling as proof of effectiveness.

## Discovery status and remaining work

Product questioning through Q70 is complete; the user's final review feedback has been incorporated. Discovery is ready to close for architecture review. Current decisions are in [the digest](README.md), engineering policies in [engineering standards](engineering-standards.md), and derived examples/unresolved technical work in [validation scenarios and gates](validation-scenarios.md).

Confirmed changes supersede early proposals: app privacy lock is excluded after Q47; all natural-cycle forecasts pause during hormonal contraception under Q63; phase/fertility estimates remain required MVP scope under Q68; generic notification text and off-by-default reminders are confirmed in Q70. Initial supported platform is installed iPhone PWA, not Android. No framework, final algorithm, final design system, tooling config, or branch integration mechanism has been chosen or implemented.

The closing documentation review checks the consolidated understanding and final additions for consistency. Routine engineering choices and evidence gates do not require another sequence of micro-confirmations. Material conflicts discovered later must be surfaced rather than silently changing scope.

Use root GLOSSARY.md for canonical domain language. The local-health-history/minimal-server-data trade-off is recorded in docs/adr/0001-local-health-history-and-minimal-reminder-data.md. This interview record is rationale/history; the linked digest states current scope. Discovery produced documentation only, not implementation, a final specification, or GitHub issues.
