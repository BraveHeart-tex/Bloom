# Discovery review: current decisions

Status: final review feedback incorporated; ready for discovery closure and architecture review. Updated 2026-12-20. This is not a final implementation specification or issue backlog.

The subsequent [technical architecture review](../architecture/README.md) records implementation direction, consequential ADRs and unresolved validation gates without changing this approved scope. The [approved implementation specification](../spec/README.md) decomposes both into contracts and acceptance criteria; its [review refinements](period-tracker.md#specification-review-refinements) are reflected below.

Use this digest for current decisions and [the interview record](period-tracker.md) for their rationale and Q-number provenance. Later explicit decisions supersede earlier proposals. Research recommendations are not automatically approved requirements. Engineering detail and evidence gates below do not reopen settled product scope.

## Product and scope

A private wellness companion for adults tracking their own periods, including variable cycle timing. Its primary promise is preparedness and remembering personal patterns with little effort. Period dates alone must provide core value; daily engagement and optional observations are not required. Initial support is an installed iPhone Home Screen PWA, in English, with one active reminder device per user. Access is restricted to an email allowlist, initially about two users; that number is not a hardcoded capacity. Production quality is required despite the small audience. [Q1–Q3, Q19, Q28, Q54, Q60, Q67](period-tracker.md)

Included in the MVP: period/history logging, optional observations and encounters, descriptive insights, next-period possible-start estimates, ovulation/fertile-window and phase estimates for optional awareness, configurable phone reminders, offline local tracking, and encrypted manual backup/restore. Fertility and phase features remain MVP requirements; their documented, cited policies are MVP work. This is not a conception-support workflow, pregnancy-risk calculator, contraceptive method, or diagnostic product. [Q8–Q9, Q21–Q30, Q39, Q44, Q55, Q68](period-tracker.md)

Excluded: pregnancy-chance estimates; dedicated pregnancy/postpartum/perimenopause programs; automatic cloud backup/recovery; automatic multi-device health-data synchronization; history merging during restore; a separate app privacy lock and its password/PIN/device-unlock flows; Android as an initial supported target; advertising trackers, third-party product analytics, and session replay. Q45–Q46 are superseded by the reassessment after Q47. Backup-file passwords remain required. [Q8, Q23, Q27–Q28, reassessment after Q47, Q57, Q61, Q67](period-tracker.md)

## Language and period history

Use [the root glossary](../../GLOSSARY.md). Reported observations, estimates, explicit absence, and missing information have distinct meanings. An omitted value remains unknown. Never manufacture recorded events from a forecast or an unfilled field. [Q3–Q7, Q34–Q38, Q43, Q59](period-tracker.md)

Users record a period start and may add its last bleeding day later; daily entries are not required. The end remains unknown until reported. With both boundaries known, duration is their inclusive calendar span, not a count of confirmed bleeding days. Interrupted bleeding can belong to one period or separate periods according to the user; no automatic split cutoff. Spotting is separate and does not automatically start or extend a period. Incomplete history gaps can be marked without guessed dates and must not be treated as confirmed cycle lengths. [Q4–Q7, Q43, Q58–Q59](period-tracker.md)

## Calendar dates and reminder time

**Health records use calendar-date semantics, not timezone-dependent timestamps.** Period starts, last bleeding days, flow, spotting, symptoms, mood, energy, discharge, encounters, and other historical observations retain their assigned calendar dates when device timezone changes. A save/audit timestamp, if used, is separate metadata and must not redefine the recorded day. Only an intentional user correction changes an observation's assigned date; storage, migration, export, and restore must preserve it. Period duration counts inclusive calendar dates, not elapsed 24-hour blocks. This establishes semantics without selecting a storage representation.

"Today" is the device-local calendar day when creating an entry; future timezone changes do not reassign it. Reminder scheduling may follow the current device-local clock after the server receives an update, as established in Q56. Reminder delivery instants and timezone handling must remain separate from health-record dates. Validation covers midnight, month/year boundaries, leap dates, timezone travel, and daylight-saving transitions where applicable. [Confirmed final feedback](period-tracker.md#final-review-feedback), [validation scenarios](validation-scenarios.md#meaningful-behavior-scenarios).

## Optional logging

| Observation | Approved choices and rules |
| --- | --- |
| Period flow | One daily choice: No flow, Light, Medium, Heavy. Blank is unrecorded. No flow may coexist with spotting and does not set period boundaries. |
| Spotting | One daily choice: Spotting noticed or No spotting noticed. Blank is unrecorded. Independent of flow (either may coexist with No flow) and never sets or extends period boundaries. Low-friction single control. Added in [specification review](period-tracker.md#specification-review-refinements). |
| Physical symptoms | Cramps/pain, headache, bloating, breast tenderness. One-tap presence with optional Mild/Moderate/Severe intensity; no implicit severity. |
| Mood | Daily multi-select: Happy, Calm, Neutral, Irritable, Anxious, Sad. Neutral is explicit; blank is unrecorded. |
| Energy | One daily choice: Low, Usual, High, relative to the user's typical energy. No inference from mood or phases. |
| Discharge | Daily multi-select textures: Sticky, Creamy, Watery, Stretchy/egg-white-like. None noticed and Not sure are each exclusive with every other choice. Blank is unrecorded. Editable/removable history; spotting can coexist. No quantities, colors, odors, clinical classifications, automatic fertility influence, ovulation confirmation, or diagnosis. |
| Sexual activity | Explicitly enabled section, covering partnered and solo encounters. Multiple encounters per day; only date required, defaulting to today. Broad activity labeling is optional. Own orgasm: optional Yes/No/Unsure. Specific reported protection methods allow multiple selections; omitted differs from explicit No method used. No correctness/effectiveness inference or risk calculation. |

Disabling sexual logging hides its tools/entries while retaining records; deletion is separate. When enabled, discreet calendar day markers reveal entry presence; details require opening the day. Encounter details stay out of Today. Ongoing hormonal contraception is an explicit Settings context, never silently inferred from encounter methods. The activity labels (Solo, Partnered) and the verified protection-method vocabulary are fixed in the [approved specification](../spec/README.md#domain-records-and-invariants). [Q10–Q17, Q33–Q38, Q53, Q59, Q62](period-tracker.md)

## Core journeys and presentation

- Onboarding permits the most recent period start if known and allows skipping. Add history later through Calendar; insufficient history must not produce invented personalized forecasts.
- Bottom navigation: Today, Calendar, Insights; Settings separate. Today prioritizes period status/estimate and one clear logging action. Calendar supports dated entries and corrections. Insights describes recorded history with incomplete data visible. Historical averages may accompany ranges and counts where statistically meaningful, labeled as summaries of recorded history rather than predictions, using only eligible records under the domain contracts ([specification review](period-tracker.md#specification-review-refinements)).
- Routine daily selections autosave with honest feedback and easy undo. The selected date stays obvious. Unknown period ends must not silently imply continued bleeding.
- The next-period headline uses a possible-start window, e.g. "Your period may start December 24–28." Those dates are illustrative, not a fixed formula. When the window passes without an entry, optionally ask "Has your period started?" with Log period / Not yet; retain the past estimate instead of silently rolling it forward.

Sources: [Q17–Q18, Q39–Q43, Q53](period-tracker.md).

## Prediction semantics

Forecasts use period-date history; optional symptom, mood, energy, discharge, and encounter observations remain descriptive and do not alter forecast dates. Context, incomplete-gap markers, and manual pause govern eligibility. All natural-cycle forecasts pause during active hormonal contraception, including period, phase, and fertility estimates. Users may manually pause all estimates and related reminders without deleting history or giving a reason. Resumption must meet applicable eligibility criteria. [Q31–Q32, Q55, Q62–Q63](period-tracker.md)

A possible-onset interval, predicted bleeding run, fertile window, estimated ovulation date, and estimated phase are different concepts. All MVP ovulation outputs remain estimates, not confirmed ovulation or observations of hormone state. Fertile-window estimates must not imply safe days, contraceptive effectiveness, or pregnancy likelihood. The approved supportive phase content acknowledges estimated timing without predicting energy, mood, or productivity. Each output follows a documented policy from a cited calendar method, with eligibility, uncertainty and unavailable rules, including behavior for irregular cycles and incomplete history; the only default is a 28-day starting cycle ([prediction approach](period-tracker.md#prediction-approach-cited-calendar-estimates)). The [mandatory prediction gates](engineering-standards.md#mandatory-prediction-safety-and-validation) require regression evidence. Exact methods and numbers are set in the P1 policies with cited sources. [Research and gates](period-history-prediction-validation-research.md), [phase content](cycle-phase-reminders-research.md).

## Privacy, access, recovery, and reminders

Full health history stays on-device; the operator must have no mechanism to remotely inspect it. Health information is prohibited from application logs, error/crash reports, analytics, and third-party tracking, and remotely loaded third-party executable scripts and prohibited SDKs are forbidden. Under the product owner’s subsequent 2026-12-20 approval, reviewed bundled dependencies and approved application releases are trusted application code; per-dependency browser isolation is not required. Backup encryption and decryption happen entirely on-device. The server may retain minimal messaging-destination and upcoming schedule data, which remains sensitive and requires restricted access and an explicit retention policy. FCM and Cloudflare remain user-selected platform direction. The [mandatory privacy boundaries and threat model](engineering-standards.md#mandatory-privacy-boundaries-and-threat-model) define operator access, notification-metadata lifecycle, and architecture evidence gates. Email allowlisting only controls eligibility to use the app; it is neither encryption nor, by itself, authorization to access local health records. [Q19–Q22, Q28, reassessment after Q47](period-tracker.md)

The [accepted trust model and explicit reconciliation](../adr/0004-access-and-browser-trust.md#explicit-reconciliation-with-discovery) clarify the earlier blanket script-access and operator non-access wording. Approved releases must have no remote inspection/upload feature; this is not a guarantee against compromised bundled code or malicious releases. Local-first storage does not protect against same-origin malicious code, and CSP/scanning are defense in depth. Health records and backup passwords must never be uploaded by approved application behavior; the existing minimal reminder-metadata allowance and user-controlled encrypted manual backups remain explicit. Mandatory dependency, CSP/egress and build/deployment protections are in ADR 0004. This approved clarification adds no cloud health storage or app lock.

Without a separate app lock, someone with access to an unlocked device and its accessible signed-in app may access the app's contents. This physical-device-access limitation is accepted within the existing scope; it does not reintroduce the deferred app lock or promise device-level protection.

After online sign-in/setup, users can view/log/edit offline. Signing out preserves local history but requires online sign-in with the same approved email to display it again; another approved user cannot access it. Sign-out pauses reminders; sign-in may resume preferences after an eligible schedule update. [Q44, Q50–Q51](period-tracker.md)

Manual backups contain all health history, including hidden sexual entries; state inclusion clearly. Encrypt with a separate user-chosen backup password, unrecoverable if forgotten. Restore requires the creator's approved email plus that password; replacement devices are supported. Preview backup date/summary, warn about replacing newer local history, offer an export first, then explicitly confirm replacement. No merge; failed imports preserve existing history. Saved external files remain the user's responsibility. [Q24–Q27, Q69](period-tracker.md)

Delete tracking data erases local health history and server reminder records while preserving approved access. Offline deletion erases locally immediately, shows remote deletion pending, and confirms completion only after server acknowledgement; already scheduled reminders may arrive until then. [Q48–Q49](period-tracker.md)

Phone reminders start off. Users choose period and/or phase reminders and a local time. Generic text is the default; detailed text is separately opt-in. Phase nudges are occasional, not daily. They do not prescribe feelings. Reminders follow current device-local time after the app updates the server; health-record dates follow the separate invariant above. Show pending updates. After confirmed device handover, route reminders to the newly selected device; this neither transfers nor remotely erases health history. Existing iOS push feasibility is accepted user evidence and must not be reopened as a blocker. [Q20–Q21, Q29–Q30, Q44, Q51, Q56, Q60, Q70](period-tracker.md)

## Approved visual and copy direction

Warm neutral surfaces, restrained rose/coral, strong readable type, breathing room, soft organic shapes, subtle appropriate illustrations, and a focal point on each screen. Mature and comforting, avoiding an overly feminine, childish, clinical, or generic card-heavy SaaS appearance. Distinguish recorded/predicted/uncertain information through more than color. Maintain accessible contrast, visible interactions, and purposeful subtle motion. Use Flo's hierarchy and Apple's recorded-versus-predicted distinction as principles, not templates to reproduce. [Q41, Q52](period-tracker.md)

Accessibility is a mandatory engineering quality gate and an implementation responsibility: semantic HTML and appropriate ARIA, accessible names and labels, logical keyboard navigation with visible focus, contrast, form labels with validation and error feedback, mobile touch targets, reduced motion, and non-color distinctions, verified with automated checks where practical. Not required: manual VoiceOver testing, 200% text-scaling validation, dedicated accessibility certification and separate manual real-device accessibility evidence. See [mandatory accessibility gates](engineering-standards.md#mandatory-accessibility-quality-gates); this is not optional visual polish.

Primary visual design and verification viewport: iPhone 17 in portrait, 402×874 CSS pixels, in iOS Safari and the installed standalone PWA. These are CSS viewport dimensions, not physical screen pixels. It constrains visual design verification only, not the tested device support matrix. [2026-12-20 decision](period-tracker.md#accessibility-scope-and-primary-visual-viewport)

Copy is natural, polished, and easy to understand without filler. Layout/labels carry meaning; explanations earn their place by resolving ambiguity or consequences. Brevity must not become robotic. Exact colors, type, illustration, motion, and components require visual concepts before commitment; no finalized design system has been created. [Q39–Q41, Q52](period-tracker.md)

## Engineering and remaining work

See [engineering standards](engineering-standards.md) and [validation scenarios/gates](validation-scenarios.md). Product questioning is complete and the final review feedback is incorporated. Discovery is ready to close for architecture review; remaining technical decisions are explicit gates, not new product scope. Routine tool and implementation choices belong to engineering; seek another product decision only if evidence exposes a material conflict or scope trade-off.
