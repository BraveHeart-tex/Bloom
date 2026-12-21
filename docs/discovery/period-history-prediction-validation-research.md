# Period-history prediction: evidence and validation gates

Research date: 2026-12-20. Confirmed inputs: period dates only; optional symptom, mood, energy, discharge, and encounter entries must not alter forecast dates. Adults with variable cycles are included. Ends may remain unknown; starts can be corrected retrospectively; explicitly incomplete gaps are not confirmed cycle lengths. Optional fertility displays serve awareness, with no pregnancy chances. Hormonal contraception pauses natural-cycle phase/fertility estimates; users may pause all estimates.

## Conclusion

Original research supports investigating date-history forecasting with explicit uncertainty and logging-quality handling. It does not supply a universally validated onset window, minimum-history threshold, or calendar-derived ovulation date for this PWA. **Recommendation:** validate period-onset intervals separately from fertility outputs and return an unavailable estimate when the relevant evidence is inadequate. A published method is a candidate benchmark, not validation of a new implementation.

## Three outputs with different meanings

A **possible-start window** concerns uncertainty about the next onset date. A **predicted bleeding run** concerns expected bleeding duration. A **fertile window** concerns timing around ovulation. These are separate targets and require separate labels and evaluation. Optional unknown period ends need not be imputed to establish a start-to-start interval when consecutive starts are confirmed: clinically, cycle length runs from the first day of one period to the day before the next. [NHS: cycle definition](https://www.nhs.uk/symptoms/irregular-periods/)

NHS says ovulation is difficult to pinpoint and that a day-14 expectation does not apply across different cycle lengths. A prospective study using urinary hormone metabolites found substantial fertile-window variability, even with usually regular cycles. Awareness-only intent does not turn a calendar estimate into an observation of ovulation. [NHS: periods and fertility](https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/), [Wilcox et al., BMJ 2000](https://pmc.ncbi.nlm.nih.gov/articles/PMC27529/)

## What original forecasting research establishes

**Date history plus adherence:** Li et al. developed a probabilistic next-cycle-start model using cycle lengths, accounting for potentially skipped tracking and updating forecasts as time passes. They evaluated 186,106 Clue users, training on the first ten cycle lengths and testing the next. The cohort was restricted to ages 21–33 with natural cycles; hormonal contraception/IUD users and user-excluded cycles were excluded. Their own period-extraction rules also differ from directly recorded start/end events. They compared against mean/median and neural baselines, rather than proprietary app algorithms. [Li et al., JAMIA 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275/)

This shows a viable research direction and the importance of distinguishing tracking gaps from physiology. It does not validate cold-start forecasts, every adult age, our explicit incomplete-gap semantics, or a deployed app with two users. Model-inferred skipped tracking must not silently become confirmed bleeding history. [Li et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275/)

**Calibrated uncertainty:** Urteaga et al. evaluated probabilistic cycle-length forecasts and explicitly assessed calibration as well as prediction quality. Their study also trained on ten earlier cycles and predicted the eleventh, using selected Clue self-tracking data. The work distinguishes a concentrated forecast from a well-calibrated forecast: reporting a narrow interval alone does not demonstrate trustworthy uncertainty. Its evaluation concerns cycle-length outcomes, not a validated consumer onset-window presentation or fertile-window display. [Original paper, MLHC/PMLR 2021](https://proceedings.mlr.press/v149/urteaga21a.html), [Full paper](https://proceedings.mlr.press/v149/urteaga21a/urteaga21a.pdf)

**Ovulation is a separate validation problem:** Johnson et al. collected daily urine samples for a cycle from 949 volunteers and used LH measurements to assess calendar/app ovulation predictions. Ovulation timing varied for a given cycle length; the authors concluded cycle-length-only methods could not accurately predict an individual's ovulation day. This is direct caution against deriving confident fertility dates merely because a period predictor performs acceptably. Its particular cohort and LH-based reference are not universal proof about every possible approach. [Original study, 2018](https://www.tandfonline.com/doi/10.1080/03007995.2018.1475348)

## Applicability and data transitions

Irregular periods can involve irregular ovulation, and hormonal contraception can change bleeding patterns. The combined pill suppresses ovulation, while hormonal-coil users may continue ovulating. Therefore the confirmed hormonal-contraception pause is a conservative product rule, not a claim that every hormonal method eliminates ovulation. [NHS: irregular periods](https://www.nhs.uk/symptoms/irregular-periods/), [NHS: combined pill](https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/what-is-it/), [Lincolnshire NHS: hormonal coils](https://www.greaterlincolnshiresexualhealth.nhs.uk/services/contraception/intrauterine-contraception-coil)

The reviewed forecasting studies do not establish when our natural-cycle estimates should resume after stopping contraception. They also do not establish an appropriate eligibility count for someone entering one or two retrospective starts. **Recommendation:** keep these as validation questions; do not turn study inclusion criteria or typical clinical cycle ranges into invented forecast thresholds.

## Recommended validation gates before release

These are engineering/research recommendations, not clinical instructions or a selected algorithm.

1. **Define the reference data.** Confirm consecutive onsets, record when entries became available, and preserve incomplete gaps and corrections. Evaluate using information available at forecast time; later retrospective edits must not leak into earlier forecast evaluation. Unknown ends must remain unknown.
2. **Benchmark without optional logs.** Compare candidate date-only methods with transparent simple baselines on temporally held-out future cycles. Use an independent external cohort if obtainable and permitted; document selection and reporting differences. Two private users cannot establish general performance for variable-cycle adults.
3. **Validate the start window itself.** Measure observed coverage alongside width and onset error, including early/late misses. Evaluate separately by history availability, cycle variability, age coverage, recording gaps, and corrections. A good average point error does not establish interval calibration or acceptable subgroup performance.
4. **Test lifecycle behavior.** Check little/no history, incomplete gaps, revised onsets, a cycle continuing beyond its forecast, manual pause, contraception changes, and resumption. Validate recalculated outputs and stale-reminder cancellation without inventing events to make a history regular.
5. **Gate fertility independently.** Require a defensible reference/validation strategy for ovulation and fertile timing, with uncertainty and applicability stated. Until supported, unavailable optional fertility estimates are preferable to an exact-looking date inherited from period history. Do not label surrounding days safe or infer pregnancy chances.

Unresolved gates are dataset access, minimum-history eligibility, meaningful interval coverage/width expectations, performance for variable cycles and broader adult ages, and resumption after contraception. No final algorithm or numerical promise is selected here.

**Superseded in part (2026-12-21):** the product owner chose cited calendar methods without dataset validation ([prediction approach](period-tracker.md#prediction-approach-cited-calendar-estimates)). The validation gates above are no longer required; the findings remain the record of what such estimates cannot claim.
