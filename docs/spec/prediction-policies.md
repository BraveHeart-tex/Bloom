# Prediction policies

#### Possible-start window policy (P1)

Policy `possible-start-calendar`, version 2. Version 2 adds the set cycle length; the product owner approves it by approving the pull request that added it. A calendar estimate, not a validated forecast: Bloom claims no measured accuracy. Until gate P1 passes for this output (this policy, product-owner approval on #29 for version 1 and as above for version 2, and the #47 regression suite), it returns `unavailable: output not enabled`.

Sources:
- [S1] NHS, [Periods](https://www.nhs.uk/conditions/periods/): periods come "around every 28 days" for most women, and commonly every 21 to 35 days.
- [S2] Li K, Urteaga I, Shea A, Vitzthum VJ, Wiggins CH, Elhadad N. [A predictive model for next cycle start date that accounts for adherence in menstrual self-tracking](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275/). J Am Med Inform Assoc 2022;29(1):3-11. Its mean baseline predicts the next cycle as the average of the user's previously observed cycle lengths; it also shows that an untracked period inflates an observed cycle length (27 + 35 days recorded as one 62-day cycle).
- [S3] Munro MG, Critchley HOD, Fraser IS; FIGO Menstrual Disorders Committee. [The two FIGO systems for normal and abnormal uterine bleeding symptoms and classification of causes of abnormal uterine bleeding in the reproductive years: 2018 revisions](https://obgyn.onlinelibrary.wiley.com/doi/10.1002/ijgo.12666). Int J Gynaecol Obstet 2018;143(3):393-408, as summarized in Jain V, Munro MG, Critchley HOD, [Contemporary evaluation of women and girls with abnormal uterine bleeding: FIGO Systems 1 and 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC10952771/), Int J Gynaecol Obstet 2023;162(Suppl 2):29-42: normal cycle length 24 to 38 days; regular cycles vary between shortest and longest by up to 9 days (ages 18-25 and 42-45) or 7 days (26-41); norms are not well defined below 18 or after 45; all metrics use the previous 6 months.
- [S4] Balen AH, Tamblyn J, Skorupskaite K, Munro MG. [A comprehensive review of the new FIGO classification of ovulatory disorders](https://academic.oup.com/humupd/article/30/3/355/7615073). Hum Reprod Update 2024;30(3):355-382: the normal variation in cycle length "can be alternatively expressed as 24-38 ± 4 days".
- [S5] NHS, [Irregular periods](https://www.nhs.uk/symptoms/irregular-periods/): hormonal contraception can change bleeding patterns.

Inputs: recorded period start dates, incomplete history gaps, the contraception setting with the date it last left "Using", manual pause, the [set cycle length](records.md#domain-records-and-invariants) and the reference date. Period end dates, known or unknown, are not used and are never imputed: cycle length runs start to start ([S1], [S3]).

Evaluation, in order:
1. Manual pause or contraception "Using": `paused` (Prediction contract rules).
2. No recorded period: `unavailable: insufficient history`.
3. An open-boundary incomplete gap after the latest recorded period: `unavailable: incomplete history`. The latest recorded start may not be the most recent one, so nothing can be anchored on it.
4. The contraception setting left "Using" on date D and no period start is recorded on or after D: `unavailable: awaiting period after contraception`. Bleeding under hormonal contraception may not reflect a natural cycle ([S5]), so the anchor and every usable interval must come from after D. This rule withholds; it adds no number.
5. Anchor A = the latest recorded period start.
6. Usable cycle lengths: every cycle length (consecutive recorded starts with no incomplete gap between them) whose later start is on or after A minus 6 calendar months ([S3]'s 6-month basis), and whose earlier start is on or after D when D exists. No value is trimmed, smoothed or weighted, including very long intervals that may hide an unrecorded period ([S2]): they widen the window instead.
7. Centre cycle length C: with no usable cycle length, the 28-day starting cycle ([S1]); otherwise the arithmetic mean of the usable lengths ([S2]), rounded to the nearest whole day, halves up.
8. Window, in cycle-length days: from the smaller of the shortest usable length and C − 4, to the larger of the longest usable length and C + 4. The ±4-day minimum is FIGO's normal variation ([S4]), which is also within the 7-9 day shortest-to-longest spread FIGO calls regular ([S3]); Bloom does not record age, so no age band is chosen. A window day earlier than A + 1 becomes A + 1. With the starting cycle the window is A + 24 to A + 32.
9. Set cycle length S, when there is one: the window is the single day A + S, in place of the window of step 8 **(product-owner decision, 2026-12-31)**. The number is the user's own statement, so it has no cited source, and Bloom adds no spread to it. Steps 1-4 still apply first. The ovulation, fertile-window and phase policies take C, low and high from steps 5-8 and never use S: a single day would shorten the fertile window and could make other days look safe.
10. Result: `available` with the window dates [A + low, A + high] inclusive, or the day A + S, an uncertainty basis (set cycle length, starting cycle, or the usable count, mean, shortest and longest) and provenance (policy ID and version, input data revision, reference date).

Variability: irregular recorded cycles only widen this window; this output has no variability limit and never returns `unsupported variability`. The variability limit that withholds ovulation, fertile-window and phase estimates belongs to their own policies ([ovulation and fertile window](#ovulation-and-fertile-window-policies-p1); [phase](#estimated-cycle-phase-policy-p1)). Contraception "not set" is eligible.

Passed window: when the reference date is after the window end and no start after A is recorded, the result is the same window marked passed, with the check-in. No new window is computed until a new period start is recorded; that start becomes the new anchor. Because evaluation depends only on current data, re-evaluating after an invalidation gives the same passed window unless the data changed.

Corrections and invalidation: any period or gap create, edit or delete, contraception, pause or set cycle length change, restore, or policy version change re-evaluates from current data under the Prediction contract rules. Earlier windows are not kept or compared.

Resumption: after a manual pause ends, evaluation uses all current history. After contraception leaves "Using", step 4 and the D bound in step 6 apply until enough post-D history exists; the first post-D start uses the 28-day starting cycle.

Unavailable reasons for this output (closed set) and their copy:

| Reason | Copy |
| --- | --- |
| `output not enabled` | Period estimates aren't available yet. |
| `insufficient history` | Record a period to see when your next one may start. |
| `incomplete history` | Your history after October 7 is marked incomplete. (The date is the last recorded day of the latest period, or its first day when the last is unknown.) |
| `awaiting period after contraception` | Estimates return once you record a period after stopping hormonal contraception. |

Label and explanation: every available or passed window is worded as an estimate, with no "Estimate" label, and a **How this is estimated** button opens the explanation **(product-owner decision, #43, 2026-12-31)**. Copy (illustrative values):
- Available: "Your period may start December 24 to 28".
- Available, set cycle length: "Your period may start around July 22".
- Passed, set cycle length: "Your estimate was around July 22", from July 23, then the same check-in.
- Passed: "Your estimate was December 24 to 28", then "Has your period started?" with Log period and Not yet.
- Explanation, starting cycle: "Bloom doesn't have a full cycle from your history yet, so this assumes a 28-day cycle, a common length, counted from your last period start. The window runs 4 days either side, because even regular cycles vary. Once you've recorded two periods in a row, Bloom uses your own cycles instead. This is an estimate, not a tested forecast."
- Explanation, set cycle length: "Based on the 28 days you set as your cycle length, counted from your last period start. You can change it in Settings. This is an estimate, not a tested forecast."
- Explanation, recorded cycles: "Based on your 5 recorded cycles from the past 6 months: average 29 days, shortest 27, longest 33. The window covers your shortest to longest cycle, and at least 4 days either side of the average, because even regular cycles vary. This is an estimate, not a tested forecast."

Known limitations: the sources define normal cycle variation and describe a baseline; none validates this window's coverage. FIGO norms are not well defined below 18 or after 45 ([S3]). Unrecorded periods inflate the mean and widen the window ([S2]); marking an incomplete gap removes that interval. Recent changes in cycle length take up to 6 months to leave the calculation. A set cycle length shows one day even when recorded cycles vary, and stays wrong until the user changes it; Settings shows the recorded average beside it.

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

Label and explanation: every available or passed result is worded as an estimate, with no "Estimate" label, and its row under "More estimates" opens the explanation **(product-owner decision, #43, 2026-12-31)**. Copy (illustrative values: anchor November 26; 5 recorded cycles, average 29, shortest 27, longest 33):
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

Each available result carries the phase, its start date, the estimated luteal start L with its range, an uncertainty basis (starting cycle, or the usable count, mean, shortest and longest, plus the 10-16 day offset range) and provenance (policy ID and version, input data revision, reference date). Within the variability limit, L is always before the first day of the window of possible-start step 8. A short set cycle length can put the expected day of step 9 on or before L; each output still shows its own result.

Reminder-eligible transition events (closed set): one, the estimated luteal start, due on L. It is eligible only while this output is `available`, not passed, and L is on or after the reference date (the planner drops a due time already past); it carries the template parameter phase name "luteal" and nothing else. The follicular phase starts on a recorded period start, an observation, so it has no estimated event; the period reminder covers its approach. [Reminder planning](reminders.md#reminder-planning-client) bounds, same-date merging and the consecutive-day rule apply.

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

Label and explanation: every available or passed result is worded as an estimate, with no "Estimate" label, and its row under "More estimates" opens the explanation **(product-owner decision, #43, 2026-12-31)**. Copy (illustrative values: anchor November 26; 5 recorded cycles, average 29, shortest 27, longest 33; O December 11, L December 12, range December 6-20):
- Follicular, available: "Estimated phase: follicular", with "Your luteal phase may start around December 12".
- Luteal, available: "Estimated phase: luteal", with "Since around December 12".
- Passed: "Estimated phase: luteal", with "Your period window has passed. This estimate updates when you record a period."
- Explanation, starting cycle: "Bloom doesn't have a full cycle from your history yet, so this assumes a 28-day cycle, a common length. The follicular phase runs from the first day of your period through ovulation; the luteal phase runs from the day after ovulation until your next period. Bloom uses its ovulation estimate, 14 days before your next period may start, so the change could come anywhere from December 5 to December 19. This is a calendar estimate: it doesn't measure your hormones and can't tell you how you'll feel." (With the starting cycle from November 26.)
- Explanation, recorded cycles: "Based on your 5 recorded cycles from the past 6 months: average 29 days, shortest 27, longest 33. The follicular phase runs from the first day of your period through ovulation; the luteal phase runs from the day after ovulation until your next period. Bloom uses its ovulation estimate, 14 days before your next period may start, so the change could come anywhere from December 6 to December 20. This is a calendar estimate: it doesn't measure your hormones and can't tell you how you'll feel."
- Phase reminder, detailed text (illustrative): "You may be entering your luteal phase, by estimate. Take things at your own pace." Generic text names no phase.

Forbidden in all copy, including reminders: any prediction or prescription of mood, energy, productivity, sociability, creativity, appetite or capability; fertility, ovulation or pregnancy in reminders; "confirmed", "expected" and accuracy claims; PMS or other diagnoses.

Known limitations: the 14-day offset is the conventional model; measured luteal phases average 12.4 days with a 95% CI of 7-17 ([S7]), so the true transition can fall outside the range. Most cycle-length variation is in the follicular phase ([S7]), and ovulation can come anywhere from day 10 to 21 ([S11]). A cycle may have no ovulation, which a period calendar cannot detect. FIGO norms are not well defined below 18 or after 45 ([S3]). Contraception methods other than the combined pill are not distinguished: "Using" pauses every method.
