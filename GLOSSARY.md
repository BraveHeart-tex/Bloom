# Period tracking

Language for recording periods and remembering personal patterns, while distinguishing reported experience from estimates.

## Language

**Recorded observation**:
Something the user reports experiencing on a particular date or over a particular interval. It represents their report, not independent medical verification.
_Avoid_: Verified event, prediction

**Estimate**:
An inferred timing or duration rather than a user-reported observation. An estimated period end does not establish the actual end.
_Avoid_: Confirmed date, recorded observation

**Unknown**:
Information that has not been established by the user's entries. An unlogged symptom is not a report of absence, and an unreported period end establishes neither an end date nor continued bleeding.
_Avoid_: Absent, none, ongoing

**Period end date**:
The last calendar day of menstrual bleeding in a recorded period, as the user gives it, included in that period's duration. It is not the first day without bleeding. The user may give it before it arrives; until that day has passed, it does not establish that bleeding lasted until then.
_Avoid_: First day without bleeding

**Spotting**:
User-reported very light bleeding, recorded separately from a period. A spotting entry alone does not establish a period start or extend its recorded dates.
_Avoid_: Period start, diagnosis

**Spotting color**:
The color a user reports for spotting. It records what they saw, not a diagnosis.
_Avoid_: Flow, discharge color

**Sexual encounter**:
An individual instance of partnered or solo sexual activity reported by the user on a calendar date. Multiple encounters may be recorded on the same day, with optional details attached to each encounter.
_Avoid_: Daily sexual-activity total

**Reported protection method**:
A method the user reports in connection with a sexual encounter, including contraception or a barrier method. Multiple methods can be reported; their presence does not establish correct use, effectiveness, or a calculated risk.
_Avoid_: Protected status, safe sex

**Menstrual cycle**:
The interval from the first day of one period through the day before the next period. It includes more than the days of menstrual bleeding.
_Avoid_: Period (when referring to the entire cycle)

**Estimated cycle phase**:
An inference about timing within the menstrual cycle, distinct from a reported observation or measured hormone state. It does not establish how the user feels or prove that ovulation occurred.
_Avoid_: Confirmed phase, hormone measurement

**Discharge observation**:
A user's description of vaginal discharge noticed on a calendar day, distinct from a period or spotting observation. It records their experience without establishing ovulation, fertility, or a diagnosis.
_Avoid_: Confirmed ovulation, diagnosis

**None noticed**:
An explicit report that the user did not notice discharge on the selected day. It is distinct from leaving discharge unrecorded and does not establish vaginal dryness or absence of biological secretions.
_Avoid_: Not recorded, dry

**Not sure**:
An explicit report that the user is unsure how to describe the discharge observation. It is distinct from leaving the field unrecorded or choosing None noticed.
_Avoid_: Not recorded, None noticed

**Incomplete history gap**:
An interval in period history the user identifies as missing period information, even if the missing dates are unknown. The interval between its known entries is not a confirmed cycle length.
_Avoid_: Long cycle (when completeness is unknown), invented period

**Period duration**:
The inclusive calendar span between a recorded period's start and end dates, when both are known. It does not establish that bleeding occurred on every enclosed day or count only days with a recorded flow entry.
_Avoid_: Number of confirmed bleeding days

**No spotting noticed**:
An explicit report that the user did not notice spotting on a calendar day, distinct from leaving spotting unrecorded. It does not establish absence of bleeding and does not change period boundaries.
_Avoid_: Not recorded, no bleeding

**No flow**:
An explicit user report of no period flow on a calendar day, distinct from leaving flow unrecorded. It may coexist with spotting and does not itself end or split a recorded period.
_Avoid_: Not recorded, no spotting

**Period**:
A user-reported episode of menstrual bleeding, with boundaries identified by the user. A brief interruption does not by itself establish a separate period.

**Period start date**:
The calendar date the user identifies as the beginning of a period. A separate spotting entry does not automatically establish or move it.

**Cycle length**:
The number of calendar days from one period start to the next consecutive period start, when the intervening history is established as complete. A gap known to contain missing period information is not a confirmed cycle length.

**Set cycle length**:
The number of days the user states as their cycle length. It is their statement, not a recorded cycle length or an average, and it replaces recorded cycles in every estimate.
_Avoid_: Average cycle, cycle length (without "set")

**Usual period length**:
The number of days the user states their periods usually last. It suggests a period end date when a period is recorded, never establishes one, and decides how many days an expected period covers.
_Avoid_: Period duration, average period

**Expected period**:
The days Bloom predicts for an upcoming period, from one expected start. It is an estimate, and a recorded period replaces it.
_Avoid_: Possible-start window, possible start, confirmed period

**Late period**:
An expected period whose expected start has passed with no new period recorded. It says nothing about the cause.
_Avoid_: Passed window, missed period

**Estimated ovulation date**:
One inferred date for ovulation in a cycle, distinct from a directly reported observation or confirmation that ovulation occurred. It does not establish pregnancy chances or contraceptive safety.

**Fertile-window estimate**:
The 5 days before the estimated ovulation date and the day itself, when pregnancy is possible. It does not establish that dates outside the interval are safe for contraception.

**Ongoing contraception context**:
The user-reported current hormonal-contraception status, separate from methods reported for individual sexual encounters. An encounter report does not automatically change this context.

**Prediction pause**:
A state in which cycle estimates and their related reminders are suspended while observation logging and history remain available. It does not delete recorded history.
