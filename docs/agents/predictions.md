# Predictions

How Bloom predicts the next period, ovulation, the fertile window and the cycle phase, and how it says so. The product owner set these rules in [#707](https://github.com/BraveHeart-tex/Bloom/issues/707) on 2027-01-01: being simple and easy to understand comes first, as in Flo, Clue and Apple's Cycle Tracking. The numbers, sources and exact words are in the [prediction policies](../spec/prediction-policies.md).

## Rules

1. **Show one answer.** One date for the next period, one for ovulation, one for the phase change. Never show a range of possible dates, in any screen, sheet, mark or reminder. The fertile window and the days of a period are real spans, so they show as spans.
2. **Say it directly.** "Period in 5 days", "Period 2 days late", "Luteal phase". "Around" before a date is the only softening word outside an info sheet: no "may", "might", "could be", "possible" or "likely".
3. **Put the method and the doubt in the info sheet,** in at most four short sentences. Say once that cycles vary.
4. **Use one cycle length everywhere:** the length set in Settings, then the recorded average, then 28 days. Two screens never disagree.
5. **Predict when there is enough to predict.** Withhold only for a reason in the policy's closed list, then say the one thing the user can do to get the prediction, or the plain reason when there is nothing to do.
6. **Predictions never look like recorded days,** and the difference never depends on color alone.
7. **Never claim** safe days, pregnancy chances, contraceptive effect, confirmed ovulation, measured accuracy, or how someone will feel.

| Write | Not |
| --- | --- |
| Period in 5 days | Your period may start December 28 to January 5 |
| Period 2 days late | Your estimate was January 1 |
| Around December 18 | Could be December 12 to 26 |
| Luteal phase | You may be in your luteal phase |

"Spotting possible" in Calendar is a heads-up about spotting, not a prediction of a date, and keeps its name.

## When you change a prediction

- **Don't add caution on your own.** A wider range, a new withheld case, a softer word or an extra warning changes these rules, so ask the product owner first. Rule 7 is the only safety wording every prediction needs, plus "Don’t use it to prevent pregnancy" in the fertile window's sheet.
- **Compare with the popular trackers** when a case is not covered here, recommend what they do, and ask in plain words with an example date.
- **Cite a published source** for each biological number. Say so in the policy when a number is a product choice.
- **Change the policy first,** with a new version, then the code and its tests.
- **Older material loses.** A ticket, frame, comment or discovery record from before 2027-01-01 that shows a range or hedged wording is out of date. Follow this file and the policies, and correct the ticket.
