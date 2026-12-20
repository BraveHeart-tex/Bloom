# Cycle-phase reminders research

Research date: 2026-12-20. Scope: supportive reminders around the menstrual cycle, including approaching phases. FCM and Cloudflare are confirmed infrastructure preferences; the user has accepted iOS PWA delivery as reliable enough. This note addresses content and domain meaning, not infrastructure or a prediction algorithm.

## Conclusion

**Recommendation:** offer optional cycle-aware encouragement that acknowledges estimates and invites the user's own experience. A calendar-estimated phase should not determine a promised mood, energy level, or productivity capacity. “Keep crushing it” can be a chosen encouraging tone without claiming that biology predicts how this person feels.

## Terminology and what the app knows

A **period**, or menstruation, is bleeding as the uterine lining is shed. The **menstrual cycle** spans from the first day of one period to the day before the next. Therefore “phases of the menstrual cycle” is more accurate than “phases of the period” for the requested feature. [NICHD: menstruation](https://www.nichd.nih.gov/health/topics/factsheets/menstruation), [NHS: irregular periods](https://www.nhs.uk/symptoms/irregular-periods/)

The ovarian sequence is follicular development, ovulation, then the luteal phase. Menstrual bleeding occurs at the beginning of the cycle and overlaps the early follicular phase; it is not a separate ovarian stage that must finish before follicular development begins. NHS England's cycle diagram shows follicular and luteal phases with ovulation between them and bleeding at the start. The familiar four-part presentation can be an educational simplification, but should not imply four mutually exclusive biological states. [NHS England: menstrual-cycle diagram, page 3](https://www.england.nhs.uk/wp-content/uploads/2023/11/PRN00250-dst-making-a-decision-about-heavy-preiods.pdf), [NICHD: cycle physiology](https://www.nichd.nih.gov/health/topics/factsheets/menstruation)

A logged bleed is a reported observation. Inferring ovulation or a later phase from dates remains an estimate, not a measurement of current hormones or proof that ovulation occurred. A prospective hormone-measurement study found variable ovulation/fertile-window timing even in people describing their cycles as regular. Irregular periods may involve irregular ovulation. **Implication:** actual ovarian phase is not established by a period calendar alone. [Wilcox et al., original prospective study](https://pmc.ncbi.nlm.nih.gov/articles/PMC27529/), [NHS: irregular periods](https://www.nhs.uk/symptoms/irregular-periods/)

Applicability also depends on contraception: the combined pill prevents ovulation, while most hormonal-coil users continue to ovulate. A generic natural-cycle narrative should not automatically be applied to every contraceptive user. [NHS: combined pill](https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/what-is-it/), [Lincolnshire NHS: hormonal coil](https://www.greaterlincolnshiresexualhealth.nhs.uk/services/contraception/intrauterine-contraception-coil)

## What mood and energy evidence supports

NHS describes PMS symptoms in the weeks before a period, including mood changes, tiredness, and sleep problems; symptoms differ between people and can vary month to month. It recommends symptom diaries for at least two cycles. This supports helping users notice their own recurring experiences rather than assigning an experience to everyone. [NHS: PMS](https://www.nhs.uk/conditions/pre-menstrual-syndrome/)

The Office on Women's Health describes possible energy changes using conditional language and explicitly says some people report lower energy during a period while others report more. Its physical-activity page was last updated in 2021, so it should not be treated as a complete review of current performance research. Neither that general educational guidance nor the NHS PMS guidance establishes an individual's future productivity from a calendar estimate. This is a limit of what these sources support, not a claim that no relevant research exists. [Office on Women's Health: activity and cycle](https://womenshealth.gov/getting-active/physical-activity-menstrual-cycle)

## Recommended content boundaries

- Make phase-aware nudges optional, with tone and timing preferences. Use “estimated” when the trigger depends on estimated dates, and permit a neutral check-in when a phase estimate is unavailable or inapplicable.
- Prefer “Your period may be approaching. How are you feeling?” or “Feeling good today? Keep going at your own pace.” These are illustrative copy, not medical predictions.
- If personal logs support a recurring observation, say “You've logged lower energy around this time before.” Keep it descriptive; missing logs do not mean no symptoms, and correlation does not establish hormonal causation.
- Treat explanatory content as general health information. Do not diagnose PMS, infer a hormonal imbalance, prescribe an activity schedule, or guarantee that a phase makes someone energetic, sociable, creative, or less capable.

## Next discovery question

Should phase-aware reminders be an optional supportive check-in that avoids predicting feelings, with personal pattern wording only when the user chooses to log relevant experiences?
