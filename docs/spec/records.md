# Calendar dates and records

### Calendar-date contract

- Health dates are validated fixed-width Gregorian `YYYY-MM-DD` values (`CalendarDate`). Impossible dates are rejected at every boundary (command, import, migration). Lexical order is used only after validation.
- Arithmetic (add, compare, inclusive span) uses a small Temporal.PlainDate-based interface, with a pinned polyfill if the supported matrix needs one. No `Date` parsing of date strings, no elapsed-millisecond arithmetic, no timezone conversion of health dates.
- "Today" for a new entry is the device-local calendar date at creation. Later timezone changes never reassign it. Only an explicit user correction changes an assigned date.
- Save/audit instants are separate UTC metadata and never redefine a record's date.
- Reminder clock handling (ZonedDateTime, IANA zones) is a separate module and never touches health dates.

### Domain records and invariants

Each record has an opaque random ID and an integer revision unless stated.

#### Period

- Fields: start date (required), end date (optional; the period end date, the last bleeding day, inclusive).
- Invariants: end ≥ start. A command refuses a new or changed start after the device-local today as `invalid`, and a new or changed end more than 14 days after it **(product-owner decision, 2026-12-31)**. The 14 days catch typing mistakes and are not a medical limit. A stored date is not checked again, so travel or a restore never invalidates a record **(product-owner decision, 2026-12-25)**. An end that is today or later has not passed yet: it is stored like any other end, with no extra field and no prompt once it passes, and only summaries and copy treat it differently **(product-owner decision, 2026-12-31)**. Unknown end is unknown: not ongoing, not a typical end. Period duration = inclusive calendar span when both are known. Flow and spotting entries never move boundaries. No automatic splitting, merging or inferred missing periods. A later period never establishes an earlier period's end.
- Overlap **(approved spec choice)**: two periods overlap if their known date spans intersect, or if a period's start falls on or after another period's start and on or before that period's known end. A period with unknown end does not extend past its start for overlap purposes, but any period starting after it requires that, if its end is later recorded, the end precedes the next period's start. Two periods may not share a start date. A create/edit that would violate this returns a conflict result naming the conflicting period(s); the UI shows both and offers to edit either. Nothing is merged or adjusted automatically.

#### Daily observation

(one per calendar date, all fields optional; absent field = unknown)

- Flow: one of No flow, Light, Medium, Heavy.
- Spotting: one of Spotting noticed or No spotting noticed, or absent (not recorded). [Approved in specification review](../discovery/period-tracker.md#specification-review-refinements). Independent of flow: any flow value, including No flow, may coexist with either answer. Neither answer changes period boundaries. Interaction: a single two-option control (tap to choose, tap the selected option again to clear); the color is never required. Spotting noticed may carry one optional color: Light red, Red, Dark red or Brown. Without Spotting noticed there is no color. Tapping the chosen color again removes only the color; clearing or replacing Spotting noticed removes both in one write **(product-owner decision, #776, 2027-01-02)**.
- Symptoms: for each of Cramps/pain, Lower back pain, Leg pain, Headache, Bloating, Breast tenderness, either absent or present with intensity Mild, Moderate, Severe or unspecified. Every combination is allowed. Lower back pain and Leg pain do not change what Cramps/pain means, in new or earlier entries **(product-owner decision, 2026-12-31)**.
- Mood: non-empty set from Happy, Calm, Neutral, Irritable, Anxious, Sad, Sensitive, Mood swings, or absent. Neutral is an explicit value. Sensitive means easily upset or tearful, and Mood swings means feelings that change suddenly. Moods have no intensity **(product-owner decision, 2026-12-31)**.
- Energy: one of Low, Usual, High, or absent.
- Discharge: non-empty set from Sticky, Creamy, Watery, Stretchy/egg-white-like; or exactly {None noticed}; or exactly {Not sure}; or absent. Selecting an exclusive option in the UI clears the others; commands and imports reject mixed sets.
- A daily observation whose fields are all absent is deleted rather than stored empty.
- Its date identifies it, and its revision is the data revision of the write that stored it, so a day deleted and recorded again never repeats an earlier revision.
- A command refuses a first observation for a day after the device-local today as `invalid`; one already stored is not checked again and can still be changed **(product-owner decision, 2026-12-25)**.

#### Encounter

(sexual encounter)

- Fields: date (required), activity label (optional; **(approved spec choice)** Solo or Partnered), own orgasm (optional; Yes, No, Unsure), reported protection methods (optional; non-empty set of methods, or exactly {No method used}).
- A new encounter cannot be dated after device-local today **(product-owner decision, #39, 2026-12-30)**.
- It keeps the data revision of the write that added it, and no time of day. A day lists its encounters in that order, which an edit does not change. A backup carries the value, and a restore sets the data revision to at least the highest one restored, so later encounters stay last **(product-owner decision, #560, 2026-12-30)**.
- Reported protection method vocabulary **(approved spec choice; verified against sources, see below; schema-versioned so it can change by migration)**, presented in groups whose headings describe kind only (never effectiveness or STI protection):
  - Barrier: Condom, Internal condom, Dental dam, Diaphragm or cap
  - Hormonal: Contraceptive pill, Patch, Vaginal ring, Injection, Implant, Hormonal IUD
  - Non-hormonal: Copper IUD, Sterilization (self or partner), Fertility awareness method, Withdrawal
  - After sex: Emergency contraception
  - Other
  - "No method used": exclusive with every other choice. Blank (omitted) is not recorded and is distinct from No method used.
  - Presentation **(approved spec choice, U1 2026-12-22)**: the five groups in this order with these headings and labels, then No method used set apart after them under "Or". **(product-owner decision, #561, 2026-12-30)** The groups start closed, and **Choose methods** opens all five at once; **Show fewer** closes them. While they are closed the chosen methods stay in view, the action reads **Show all methods**, and a saved method that is cleared stays in view until the form closes. No method used is always in view.
- Vocabulary verification: the list covers every method category on the [NHS methods index](https://www.nhs.uk/contraception/methods-of-contraception/) (combined and progestogen-only pills are one user-facing "Contraceptive pill"; female sterilisation and vasectomy are one "Sterilization (self or partner)") and the [CDC method overview](https://www.cdc.gov/contraception/about/index.html) (sponge, spermicide and lactational amenorrhea fall under Other). Dental dam is added for barrier use during oral sex per [CDC](https://www.cdc.gov/condom-use/resources/dental-dam.html), so non-penetrative and same-sex encounters are covered. Labels use plain names rather than clinical terms ("Condom", not "External male condom"). Both sources describe only condoms as STI protection and most methods as not protecting against STIs; the UI therefore shows no per-method protection, effectiveness or risk annotation. PrEP and STI testing are not glossary "reported protection methods" (contraception or barrier) and are not listed.
- Invariants: multiple encounters per date, each independent; no daily aggregate replaces them. No inference of correct use, effectiveness or risk. Methods never change ongoing contraception context.

#### Incomplete history gap

- Anchored between two consecutive recorded periods, or between a recorded period and an open boundary (before the earliest or after the latest recorded period). No dates for the missing period are stored or required.
- At most one gap per anchor interval. Editing or deleting an anchoring period updates or removes affected gaps in the same transaction; if the change would make a gap's anchors non-consecutive (for example, inserting a period inside the gap), the command writes nothing and returns a resolution-required result with both sides and their dates, and the UI asks whether the gap still applies on either side. Sent again with an answer for each side, it saves the period and the resulting gaps together. A side with no days, because the period touches a recorded one, is complete and never asked about; when neither side has days, the period saves without a question. **(product-owner decision, #527, 2026-12-30)** **(approved spec choice, U1 2026-12-22)** The UI asks once per side (Still incomplete or Complete) and keeps Save disabled until both sides are answered; Cancel saves nothing.
- When deleting a period joins the stretches on either side of it, the joined stretch is incomplete if either was. Deleting the only period removes its gaps. **(product-owner decision, #38, 2026-12-29)** Correcting a period past another one joins the stretches it leaves in the same way, and splits a gap it enters.
- An interval between consecutive recorded starts that contains a gap is never a cycle length.

#### Settings and context

- Ongoing hormonal contraception: Using / Not using / not set, plus the local date the setting last changed away from "Using" (absent if it never was "Using"). Only "Using" pauses natural-cycle outputs. Whether an output's eligibility additionally requires the context to be explicitly set is a P1 decision per output; no output requires it **(product-owner decision, #707, 2027-01-01)**.
- Manual prediction pause: on/off; no reason captured.
- Set cycle length **(product-owner decision, 2026-12-31)**: optional, a whole number from 15 to 90 days, not set by default. While set, it always decides the cycle length of [every estimate](prediction-policies.md#expected-period-policy-p1), whatever the recorded cycles say, until the user changes or clears it. Bloom never sets, changes or clears it by itself.
- Usual period length **(product-owner decision, 2026-12-31)**: optional, a whole number from 1 to 14 days, not set by default. When a new period is recorded, it fills in the last day (start plus length minus 1) only when that day is today or later; an older period's last day stays empty. The user sees the filled-in day and can change or clear it before saving. Changing the start fills it in again until the user has changed or cleared it. Correcting a recorded period fills in nothing, except in [onboarding](presentation.md#presentation-contracts), where confirming the length also saves the last day shown for the period just recorded **(product-owner decision, #608, 2026-12-31)**. The length also decides how many days an [expected period](prediction-policies.md#expected-period-policy-p1) covers, and never changes an expected start **(product-owner decision, #707, 2027-01-01)**. The suggested starting value of 4 days follows the median of 4 and mean of 4.08 days, spotting not counted, in [a study of over 378,000 users of one app](https://arxiv.org/pdf/1909.11211). It is a starting point, never shown as normal.
- The limits of both lengths catch typing mistakes. They are not medical limits, and no copy presents them as normal ranges.
- Sexual-activity section: enabled/disabled, enabled by default; a saved choice is kept **(product-owner decision, #756, 2027-01-02)** (presentation only; records retained).
- Reminder preferences: period reminders on/off, phase reminders on/off, local time, detailed text opt-in, [period lead time](reminders.md#reminder-planning-client). Stored locally only.

#### Cycle length and descriptive intervals

- Cycle length = calendar days from one period start to the next consecutive recorded start, when no incomplete-gap marker lies between them. These are "recorded start-to-start intervals" in Insights. Whether a given interval is usable as prediction input (for example, robustness to unmarked missing periods) is decided by P1, not by this definition; the rule is in the [expected period policy](prediction-policies.md#expected-period-policy-p1).

#### Insights summary eligibility

(descriptive history only; never prediction input, never shown on Today or in reminders)

- Eligible cycle-length values: every cycle length as defined above. Excluded and shown as incomplete: intervals containing an incomplete-gap marker, including the open interval before the earliest or after the latest start when it holds one. Without a marker, the open interval after the latest start is the current cycle: neither counted nor shown as excluded **(product-owner decision, #40, 2026-12-31)**.
- Eligible period-duration values: every period whose start and end are known and whose end is before the device-local today. Excluded and shown as incomplete: periods with unknown end. Excluded and shown with its last day as the reason: a period whose end is today or later, which counts from the day after its last day **(product-owner decision, 2026-12-31)**.
- No other record is silently dropped: no outlier trimming, no smoothing, no weighting. Range always shows the full spread of eligible values.
- Average: arithmetic mean of eligible values, displayed rounded to the nearest whole day, always with its eligible count and range, and labeled as a summary of recorded history (for example "29 days on average" with "Average of 6 recorded cycles, from 26 to 33 days"; illustrative copy). **(approved spec choice, U1 2026-12-22)** Shown only when at least 3 eligible values exist; below that, show the individual values and count only, with a line such as "An average appears after 3 cycles" (illustrative). This minimum is a descriptive display rule, not a clinical, prediction or eligibility threshold, and does not constrain P1.
- Excluded values are visible, each listed under "Not counted" with its dates and reason, never hidden.
- Symptom summaries: count of days each symptom was recorded present, and the dates; days without a record are not counted as absence. No average, rate, intensity score, correlation or causal statement.
- Historical intervals carry no per-interval contraception context; summaries describe recorded dates only and make no applicability claim.
