# Prediction policies

Every screen, copy and policy change follows the [prediction rules](../agents/predictions.md): one answer, said directly, with the doubt in the info sheet. **(product-owner decision, #707, 2027-01-01)** These policies replace the earlier versions that showed ranges. An approved frame, ticket or record that shows a range, "may start" or "Your estimate was" is out of date.

#### Expected period policy (P1)

Policy `possible-start-calendar`, version 3. The ID keeps its first name so that stored snapshots stay comparable. Version 3 replaces the range of possible dates with one expected start and adds the expected period days and the next 3 cycles **(product-owner decision, #707, 2027-01-01)**. A calendar estimate, not a validated forecast: Bloom claims no measured accuracy. Until gate P1 passes for this output (this policy, product-owner approval on #29 and the #47 regression suite), it returns `unavailable: output not enabled`.

##### Expected period sources

Sources:
- [S1] NHS, [Periods](https://www.nhs.uk/conditions/periods/): periods come "around every 28 days" for most women, and commonly every 21 to 35 days. A period "can last between 2 and 7 days" and usually lasts about 5.
- [S2] Li K, Urteaga I, Shea A, Vitzthum VJ, Wiggins CH, Elhadad N. [A predictive model for next cycle start date that accounts for adherence in menstrual self-tracking](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275/). J Am Med Inform Assoc 2022;29(1):3-11. Its mean baseline predicts the next cycle as the average of the user's previously observed cycle lengths; it also shows that an untracked period inflates an observed cycle length (27 + 35 days recorded as one 62-day cycle).
- [S3] Munro MG, Critchley HOD, Fraser IS; FIGO Menstrual Disorders Committee. [The two FIGO systems for normal and abnormal uterine bleeding symptoms and classification of causes of abnormal uterine bleeding in the reproductive years: 2018 revisions](https://obgyn.onlinelibrary.wiley.com/doi/10.1002/ijgo.12666). Int J Gynaecol Obstet 2018;143(3):393-408, as summarized in Jain V, Munro MG, Critchley HOD, [Contemporary evaluation of women and girls with abnormal uterine bleeding: FIGO Systems 1 and 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC10952771/), Int J Gynaecol Obstet 2023;162(Suppl 2):29-42: normal cycle length 24 to 38 days; regular cycles vary between shortest and longest by up to 9 days (ages 18-25 and 42-45) or 7 days (26-41); norms are not well defined below 18 or after 45; all metrics use the previous 6 months.
- [S5] NHS, [Irregular periods](https://www.nhs.uk/symptoms/irregular-periods/): hormonal contraception can change bleeding patterns.

##### Expected period inputs and evaluation

Inputs: recorded periods, incomplete history gaps, the contraception setting with the date it last left "Using", manual pause, the [set cycle length and the usual period length](records.md#domain-records-and-invariants) and the reference date. Cycle length runs start to start ([S1], [S3]), so a period end only affects how many days a predicted period has. Unknown ends are never imputed.

Evaluation, in order:
1. Manual pause or contraception "Using": `paused` (Prediction contract rules).
2. No recorded period: `unavailable: insufficient history`.
3. An open-boundary incomplete gap after the latest recorded period: `unavailable: incomplete history`. The latest recorded start may not be the most recent one, so nothing can be anchored on it.
4. The contraception setting left "Using" on date D and no period start is recorded on or after D: `unavailable: awaiting period after contraception`. Bleeding under hormonal contraception may not reflect a natural cycle ([S5]), so the anchor and every usable interval must come from after D. This rule withholds; it adds no number.
5. Anchor A = the latest recorded period start.
6. Usable cycle lengths: every cycle length (consecutive recorded starts with no incomplete gap between them) whose later start is on or after A minus 6 calendar months ([S3]'s 6-month basis), and whose earlier start is on or after D when D exists. No value is trimmed, smoothed or weighted, including very long intervals that may hide an unrecorded period ([S2]): they raise the average until they are older than 6 months or the user marks the gap.
7. Cycle length in use C, the first that exists:
   - the set cycle length, which is the user's own statement and has no cited source;
   - the arithmetic mean of the usable lengths ([S2]), rounded to the nearest whole day, halves up;
   - the 28-day starting cycle ([S1]).
8. Period length in use P, the first that exists:
   - the usual period length from Settings;
   - the mean length of recorded periods whose last day is recorded and not after the reference date, and whose start is on or after both A minus 6 calendar months ([S3]'s 6-month basis) and D, when D exists, rounded to the nearest whole day, halves up;
   - 5 days ([S1]).
9. Expected starts: E1 = A + C, E2 = A + 2C and E3 = A + 3C. The expected period days of each are the P days from its start, ending at the latest on the day before the next expected start. Three cycles ahead is a product choice, not a cited number.
10. Result: `available` with the expected periods, the basis (the set cycle length, the starting cycle, or the usable count, mean, shortest and longest) and provenance (policy ID and version, input data revision, reference date).

Every other policy uses the same A and C, so no two estimates disagree. Irregular cycles do not withhold this output. Contraception "not set" is eligible.

##### Late periods and re-evaluation

Late: when the reference date R is after E1 and no start after A is recorded, the period is late by R − E1 days. The result keeps only E1, marked late; E2 and E3 return when a new period start is recorded and becomes the anchor. E1 never moves because a day passed, and the count of late days has no limit. The check-in is offered while the period is late. From R − E1 ≥ C, one whole cycle, a period was probably not recorded, so Today also links to Calendar, where it can be added **(product-owner decision, #710, 2027-01-01)**.

Corrections and invalidation: any period or gap create, edit or delete, contraception, pause, set cycle length or usual period length change, restore, or policy version change re-evaluates from current data under the Prediction contract rules. Earlier results are not kept or compared.

Resumption: after a manual pause ends, evaluation uses all current history. After contraception leaves "Using", step 4 and the D bound in step 6 apply until enough post-D history exists; the first post-D start uses the set cycle length or the 28-day starting cycle.

##### Expected period reasons and copy

Unavailable reasons for this output (closed set) and their copy:

| Reason | Copy |
| --- | --- |
| `output not enabled` | Period estimates aren't available yet. |
| `insufficient history` | Record a period to see your next one. |
| `incomplete history` | Your history after October 7 is marked incomplete. (The date is the last recorded day of the latest period, or its first day when the last is unknown.) |
| `awaiting period after contraception` | Estimates return once you record a period after stopping hormonal contraception. |

Copy (illustrative values: E1 January 1). The explanation is in the sheet that **How this is estimated** opens, and it repeats no result:
- Before E1: "Period in 5 days", with "Around January 1".
- On E1: "Period expected today".
- Late: "Period 2 days late", with "Expected January 1", then "Has your period started?" with Log period and Not yet.
- Late by at least one whole cycle: "Period 33 days late", with "Expected January 1", and below the other actions the link "Forgot to log one? Add it in Calendar" **(product-owner decision, #710, 2027-01-01)**.
- One day reads "1 day".
- Explanation, set cycle length: "Bloom counts the 28 days you set in Settings from the start of your last period. Cycles vary, so your period may come earlier or later."
- Explanation, recorded cycles: "Your 5 cycles from the past 6 months averaged 29 days, so Bloom counts 29 days from the start of your last period. Cycles vary, so your period may come earlier or later." With one usable cycle, "Your one cycle from the past 6 months was 29 days".
- Explanation, starting cycle: "Bloom has no recent full cycle to use, so it counts 28 days from the start of your last period. Once you record your next period, Bloom uses your own cycles. Cycles vary, so your period may come earlier or later."
- When C comes from recorded cycles whose longest and shortest differ by more than 9 days, FIGO's widest regular variation ([S3]), the explanation says "Your cycles vary a lot, so this may shift." in place of "Cycles vary, so your period may come earlier or later."

##### Expected period limitations

Known limitations: one date hides how much cycles vary, and a period often comes some days before or after it. FIGO describes normal cycles as differing by up to 7 or 9 days ([S3]). The product owner accepted this for a clear answer. Unrecorded periods raise the average ([S2]); marking an incomplete gap removes that interval. Recent changes in cycle length take up to 6 months to leave the calculation. A set cycle length stays wrong until the user changes it; Settings shows the recorded average beside it. Later cycles are less certain than the next one, because any error adds up.

#### Ovulation and fertile-window policies (P1)

Two outputs, each with its own policy, version and result: estimated ovulation date, policy `ovulation-calendar` version 2; fertile-window estimate, policy `fertile-window-calendar` version 2. Version 2 replaces the 15-day ovulation range with one date and the 20-day fertile window with 6 days **(product-owner decision, #707, 2027-01-01)**. Both are calendar estimates that follow from the [expected period policy](#expected-period-policy-p1), not validated forecasts: Bloom claims no measured accuracy and never confirms ovulation. Until gate P1 passes for an output (its policy here, product-owner approval on #30 and the #48 regression suite), that output returns `unavailable: output not enabled`. Neither is enabled before the expected period.

##### Ovulation and fertile-window sources

Sources, in addition to those above:
- [S6] NHS, [Periods and fertility in the menstrual cycle](https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/): ovulation "in most women ... happens around 10 to 16 days before the next period"; "The time from the release of an egg to the start of a period is around 10 to 16 days"; the day-14 fertility estimate for a 28-day cycle "won't apply to women whose cycles are shorter or longer".
- [S7] Bull JR, Rowland SP, Berglund Scherwitzl E, Scherwitzl R, Gemzell Danielsson K, Harper J. [Real-world menstrual cycle characteristics of more than 600,000 menstrual cycles](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244/). NPJ Digit Med 2019;2:83: describes the conventional calendar model as assuming "ovulation 14 days before the next period"; measured mean luteal phase 12.4 days (95% CI 7-17); cycle length differences are "predominantly caused by follicular phase length differences".
- [S8] Wilcox AJ, Dunson D, Baird DD. [The timing of the "fertile window" in the menstrual cycle: day specific estimates from a prospective study](https://pmc.ncbi.nlm.nih.gov/articles/PMC27529/). BMJ 2000;321(7271):1259-1262: the fertile window "comprises the five days before ovulation and the day of ovulation itself"; its timing "can be highly unpredictable, even if their cycles are usually regular".
- [S9] NHS, [Combined pill](https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/what-is-it/): it works "by stopping the ovaries releasing an egg each month".
- [S10] NHS, [Natural family planning](https://www.nhs.uk/contraception/methods-of-contraception/natural-family-planning/): it "may not be suitable for you if ... you have irregular periods"; no fertility app is officially recommended by the NHS.

##### Ovulation and fertile-window evaluation

Inputs: the same as the expected period, except that no period length is used. Daily observations and encounters cannot change either output.

Evaluation, in order, identical for both outputs up to step 5:
1. Manual pause or contraception "Using": `paused` (Prediction contract rules). The combined pill stops the ovaries releasing an egg ([S9]).
2. Expected-period steps 2-4 apply unchanged: `unavailable: insufficient history`, `unavailable: incomplete history` or `unavailable: awaiting period after contraception`, with the same conditions. Contraception "not set" is eligible, and the explanation points to the setting.
3. A, C and the expected starts come from the expected period policy, whether or not that output is shown.
4. C is under 24 or over 38 days: `unavailable: unsupported cycle length`. 24-38 days is FIGO's normal range ([S3]). One unusual cycle does not withhold the estimate; only the cycle length in use counts.
5. The period is late: `unavailable: period late`.

Then, for each of the 3 expected starts E:
- Estimated ovulation date: O = E − 14, the conventional calendar offset ([S7]) and NHS's day 14 of a 28-day cycle ([S6]). It is one date, with no range.
- Fertile-window estimate: [O − 5, O] inclusive, 6 days: "the five days before ovulation and the day of ovulation itself" ([S8]). Days are not ranked.

Each available result carries the basis and provenance of the expected period policy, with its own policy ID and version.

Next result: Today shows the first ovulation date or fertile window whose last day is on or after the reference date. Once it has passed, Today shows the next cycle's. Neither output has a passed state or a check-in.

Corrections, invalidation and resumption: as the expected period.

##### Ovulation and fertile-window reasons and copy

Unavailable reasons for each output (closed set) and their copy:

| Reason | Estimated ovulation date | Fertile-window estimate |
| --- | --- | --- |
| `output not enabled` | Ovulation estimates aren't available yet. | Fertile-window estimates aren't available yet. |
| `insufficient history` | Record a period to see your ovulation date. | Record a period to see your fertile window. |
| `incomplete history` | Your history after your last recorded period is marked incomplete. Record your latest period to see an estimate. | (same) |
| `awaiting period after contraception` | Estimates return once you record a period after stopping hormonal contraception. | (same) |
| `unsupported cycle length` | This estimate works for cycles of 24 to 38 days. Yours is 42. | (same) |
| `period late` | No copy: Today has no "More estimates" section while a period is late. | (same) |

Copy (illustrative values: E1 January 1). The row's name is the title, so the result does not repeat it:
- Ovulation: "Around December 18".
- Fertile window: "December 13 to 18".
- Ovulation explanation: "Bloom counts back 14 days from your next expected period. Cycles vary, so ovulation can come earlier or later."
- Ovulation explanation, when the date shown is in the next cycle: "This is in your next cycle. Bloom counts back 14 days from the expected period at its end. Cycles vary, so ovulation can come earlier or later." **(product-owner decision, #710, 2027-01-01)**
- Fertile-window explanation: "The fertile window is the 5 days before ovulation and the day itself. Cycles vary, so it can come earlier or later. Don’t use it to prevent pregnancy."
- Fertile-window explanation, when the window shown is in the next cycle: "This is in your next cycle. The fertile window is the 5 days before ovulation and the day itself. Cycles vary, so it can come earlier or later. Don’t use it to prevent pregnancy." **(product-owner decision, #710, 2027-01-01)**
- While contraception is not set, all these explanations end with "Using hormonal contraception? Turn it on in Settings."
- When the expected period's explanation says "Your cycles vary a lot, so this may shift.", these explanations say it in place of the sentence that starts "Cycles vary".

Forbidden in all copy: safe or unsafe days, effectiveness, chance, likelihood, risk or probability of pregnancy, "confirmed" ovulation, accuracy claims, and any day ranking inside the window.

##### Ovulation and fertile-window limitations

Known limitations: the offset is the conventional model. NHS puts ovulation 10 to 16 days before the next period ([S6]), and measured luteal phases average 12.4 days and range wider ([S7]), so ovulation often falls on another day. Fertile-window timing is unpredictable even in regular cycles ([S8]), so real fertile days can fall outside the 6 days shown; days outside it are never presented as safe. Calendar estimates suit irregular periods less well ([S10]). FIGO norms are not well defined below 18 or after 45 ([S3]). Someone who uses hormonal contraception and has not set it sees estimates that do not apply to them. Contraception methods other than the combined pill are not distinguished: "Using" pauses every method.

#### Estimated cycle phase policy (P1)

Policy `phase-calendar`, version 2. A calendar estimate that follows from the [ovulation policy](#ovulation-and-fertile-window-policies-p1), not a validated forecast: Bloom claims no measured accuracy, never measures hormones and never confirms which phase the user is in. Version 2 gives the luteal start one date instead of a 15-day range **(product-owner decision, #707, 2027-01-01)**. Until gate P1 passes for this output (this policy, product-owner approval on #31 and the #49 regression suite), it returns `unavailable: output not enabled`. It is not enabled before the expected period.

##### Phase sources

Sources, in addition to those above:
- [S7] (above) defines the phases this policy uses: "The follicular phase was defined as the first day of recorded menstruation to the EDO" (estimated day of ovulation), and "Luteal phase length was defined as the day after the EDO to the day before the next day of recorded menstruation". It measured a mean follicular phase of 16.9 days (95% CI 10-30) and a mean luteal phase of 12.4 days (95% CI 7-17).
- [S11] NICHD, [About menstruation](https://www.nichd.nih.gov/health/topics/factsheets/menstruation): "The first day of bleeding is considered the first day of the menstrual cycle"; "Ovulation can occur anywhere between 10 and 21 days after the first day of a woman's menstrual cycle."

##### Phase evaluation and reminders

Phases: exactly two, follicular and luteal, separated by the estimated ovulation date ([S7]). Menstrual bleeding starts the cycle ([S11]) and falls inside the follicular phase; it is a recorded observation, not a separate estimated phase. There is no four-phase model, no "ovulation phase" and no premenstrual phase.

Inputs and steps 1-5 are those of the ovulation policy, with the same unavailable reasons. Then, with O = E1 − 14 and the luteal start L = O + 1 ([S7]: the luteal phase starts the day after ovulation):
- A ≤ R ≤ O: `available`, follicular phase, from A through O.
- L ≤ R ≤ E1: `available`, luteal phase, from L.

With the starting cycle, O = A + 14 and L = A + 15. L is one date, with no range. Each available result carries the phase, its start date, L, the basis and provenance.

Reminder-eligible transition events (closed set): one, the estimated luteal start, due on L. It is eligible only while this output is `available` and L is on or after the reference date (the planner drops a due time already past); it carries the template parameter phase name "luteal" and nothing else. The follicular phase starts on a recorded period start, an observation, so it has no estimated event; the period reminder covers its approach. [Reminder planning](reminders.md#reminder-planning-client) bounds, same-date merging and the consecutive-day rule apply.

Corrections, invalidation and resumption: as the ovulation policy. A new period start on any date, even before L, starts a new follicular phase.

##### Phase copy

Unavailable copy is that of the ovulation estimate, except `output not enabled`, "Cycle phase estimates aren't available yet.", and `insufficient history`, "Record a period to see your cycle phase."

Copy (illustrative values: L December 19):
- Follicular: "Follicular phase", with "Luteal phase starts around December 19".
- Luteal: "Luteal phase", with "Since around December 19".
- Explanation: "Your follicular phase runs from the start of your period through ovulation. Your luteal phase follows, until your next period. Cycles vary, so the change can come earlier or later." The contraception and varying-cycle sentences of the ovulation policy apply here too; the varying-cycle one replaces the last sentence.
- Phase reminder, detailed text (illustrative): "Your luteal phase starts around today. Take things at your own pace." Generic text names no phase.

Forbidden in all copy, including reminders: any prediction or prescription of mood, energy, productivity, sociability, creativity, appetite or capability; fertility, ovulation or pregnancy in reminders; "confirmed" and accuracy claims; PMS or other diagnoses.

##### Phase limitations

Known limitations: those of the ovulation policy. Measured luteal phases average 12.4 days with a 95% CI of 7-17 ([S7]), and ovulation can come anywhere from day 10 to 21 ([S11]), so the change can fall on another day. A cycle may have no ovulation, which a period calendar cannot detect.
