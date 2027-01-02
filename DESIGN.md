# Bloom design

How a Bloom screen looks: which token, component and layout to use, and where. Read it before you
change anything in the UI.

Each fact has one owner. This file holds the rules and names tokens; it holds no values.

| For                                                         | Read                                                                                         |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Exact colors, text sizes, radii, shadows and safe-area gaps | [app.css](apps/web/src/app/app.css)                                                          |
| Shared page, header, content and link classes               | [class-names.ts](apps/web/src/app/class-names.ts)                                            |
| Behavior, screen states, copy and accessibility             | [Presentation contracts](docs/spec/presentation.md#presentation-contracts)                   |
| The approved direction and why                              | [U1 record](docs/discovery/period-tracker.md#u1-visual-direction-and-remaining-spec-choices) |
| How a new look is drawn and approved                        | [Design](docs/agents/design.md)                                                              |

The parentheses after a rule name its source. `85·`, `253·`, `325·`, `343·`, `396·`, `397·` and `414·` are
[frame IDs](docs/agents/design.md#frame-ids) from the approved design tables of
[#85](https://github.com/BraveHeart-tex/Bloom/issues/85),
[#253](https://github.com/BraveHeart-tex/Bloom/issues/253),
[#325](https://github.com/BraveHeart-tex/Bloom/issues/325),
[#343](https://github.com/BraveHeart-tex/Bloom/issues/343),
[#396](https://github.com/BraveHeart-tex/Bloom/issues/396),
[#397](https://github.com/BraveHeart-tex/Bloom/issues/397) and
[#414](https://github.com/BraveHeart-tex/Bloom/issues/414); "spec" is Presentation contracts; "U1"
is the U1 record; "#278" is the product owner's review of this file, and any other `#n` is the
issue that settled the rule. When a frame and this file seem to disagree, or neither covers your case,
ask the product owner. A look no frame shows needs a [design ticket](docs/agents/design.md#design-tickets).

## Foundations

Use the token's Tailwind class, such as `bg-card` or `text-sm`. The `bloom/design-tokens` lint
rule rejects raw colors, arbitrary values and classes without a token.

The design ticket decides each color, shadow or radius in a frame that has no token, before
approval: move it to an existing token, name a new one, or accept the difference
([token decisions](docs/agents/design.md#approval)). The build ticket applies that decision.

A frame approved without a recorded decision for a value takes the nearest token. When that would
visibly change the frame, the ticket that builds the frame adds a named token to `app.css` and
shows both in its visual review. (#278)

### Color

One rose accent on blush and white. Pastels support it and never compete with it. (U1)

| Token                                       | Use it for                                                                                                   | Source                                                                                          |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `background`, `foreground`                  | The ground of every screen and full-height sheet, and its main text                                          | 85·A-Calendar, 85·A-Day-saved                                                                   |
| `foreground` as a fill                      | The disc behind the selected day in Calendar, the line under today's number, and the undo toast              | 632·D-Calendar-1-recorded, 728·A-Today-1-week, 85·A-Day-saved                                   |
| `blush`                                     | The one area that holds the focal point: the top of Today and of the access screens, the average on Insights | 85·A-Today-3-window, 85·A-Insights, 253·C-Sign-in-1-default                                     |
| `card`                                      | Cards, tiles, list groups, round header buttons and dialog sheets                                            | 85·A-Settings, 85·A-Dialog-delete                                                               |
| `card-muted`                                | Panels inside a dialog sheet, and an unchosen choice in day detail                                           | 85·A-Dialog-delete, 513·G-Day-1-empty                                                           |
| `muted-foreground`                          | Supporting text, inactive tabs and the outline of a history gap                                              | 85·A-Insights, 85·A-Calendar                                                                    |
| `muted`                                     | The fill of a disabled button                                                                                | 516·S-Split-1-unanswered                                                                        |
| `primary`                                   | The primary action, recorded period days, a switch that is on, the latest cycle bar                          | 85·A-Calendar, 85·A-Insights, 85·A-Settings                                                     |
| `secondary`                                 | The secondary action, and the icon square for flow                                                           | 85·A-Today-4-passed, 85·A-Today-3-window                                                        |
| `accent`, `accent-foreground`               | The current tab; `accent-foreground` also colors links and text actions                                      | 85·A-Today-1-no-history                                                                         |
| `ring`                                      | The outline of a chosen date tile or protection method, and keyboard focus                                   | 85·A-Encounter, 343·A-Period-3-edit, [#269](https://github.com/BraveHeart-tex/Bloom/issues/269) |
| `border`                                    | Lines between rows of one card                                                                               | 85·A-Settings                                                                                   |
| `destructive`                               | A failed save, and an action that erases data                                                                | 85·A-Day-failed, 85·A-Dialog-delete                                                             |
| `butter` with `notice-foreground`           | A note the user must read before acting                                                                      | 85·A-Dialog-restore-preview                                                                     |
| `past-estimate`                             | The expected start of a late period                                                                          | 85·A-Calendar                                                                                   |
| `intimacy`                                  | The heart for intimacy in Calendar, and nothing else                                                         | [#779](https://github.com/BraveHeart-tex/Bloom/issues/779)                                      |
| `switch-off`                                | The track of a switch that is off                                                                            | 85·A-Settings                                                                                   |
| `inverse-accent`                            | The action on the undo toast                                                                                 | 513·G-Day-8-undo                                                                                |
| `mood-face`                                 | The face of a mood icon, and nothing else                                                                    | 513·G-Day-2-logged, 513·G-Today-tiles                                                           |
| `energy-low`, `energy-usual`, `energy-high` | The fill of the battery in an energy icon, and nothing else. `energy-low` is not `destructive`               | 513·G-Day-1-empty                                                                               |

`butter`, `mint`, `sky` and `lilac` fill small shapes behind icons, always with the
`-foreground` token of the same name for the icon, except mood faces and batteries
([Icons](#icons)). On logging tiles the color stays with the subject: `secondary` for flow,
`butter` for symptoms, `mint` for mood, `lilac` for energy, `sky` for discharge.
(85·A-Today-3-window, 513·G-Day-10-full-end) In Calendar the drop for
spotting is `primary`, the dot for other logs is `sky-foreground`, and the heart for intimacy is
`intimacy`. ([#779](https://github.com/BraveHeart-tex/Bloom/issues/779))
`accent-pressed` fills recorded period days there, and `primary` edges them. (694·C-Calendar-1-busy)

### Text

Nunito is the only typeface (U1). Size and weight make the hierarchy:

| Token       | Use it for                                                                 | Source                                 |
| ----------- | -------------------------------------------------------------------------- | -------------------------------------- |
| `text-7xl`  | The number of the average cycle on Insights                                | 414·A-Insights                         |
| `text-6xl`  | Today's headline or dates, when they are the focal point                   | 710·A-Today-1-countdown                |
| `text-5xl`  | Screen titles, and Today's message when there is no date to show           | 85·A-Calendar, 85·A-Today-5-paused     |
| `text-4xl`  | Sheet titles, and the number on a summary card                             | 85·A-Dialog-delete, 85·A-Insights      |
| `text-3xl`  | Counts in a grid                                                           | 85·A-Dialog-restore-preview            |
| `text-2xl`  | Section headings                                                           | 85·A-Today-3-window, 85·A-Day-saved    |
| `text-xl`   | The primary action, and the Settings title                                 | 85·A-Today-3-window, 85·A-Settings     |
| `text-lg`   | The date in Today's header, the line by its headline, calendar day numbers | 710·A-Today-1-countdown, 85·A-Calendar |
| `text-base` | Body text, row names, text actions                                         | 85·A-Settings, 85·A-Today-1-no-history |
| `text-md`   | The value at the end of a row, segment labels                              | 85·A-Settings, 85·A-Encounter          |
| `text-sm`   | Supporting lines, save status                                              | 85·A-Insights, 85·A-Day-saved          |
| `text-xs`   | Tile labels, group headings, notes under a group                           | 85·A-Day-saved, 85·A-Settings          |
| `text-2xs`  | Weekday letters in Calendar, chart labels                                  | 85·A-Calendar, 85·A-Insights           |
| `text-3xs`  | Tab labels, weekday letters in the week strip                              | 85·A-Today-3-window                    |

- `font-black` marks headings, focal text and the chosen option; `font-extrabold` actions, tabs
  and day numbers; `font-bold` row names, unchosen options and supporting lines; `font-semibold`
  running text. In Calendar, the numbers of days after today are `font-semibold`, unless the day is
  selected. The numbers of expected period days are `font-extrabold` in `accent-foreground`.
  (85·A-Day-saved, 85·A-Today-3-window, 85·A-Settings, 694·C-Calendar-11-no-estimate,
  694·C-Calendar-10-expected-day)
- **Narrow phones** (the `narrow` variant, under 400 px wide): the titles of Calendar and Insights
  step down from `text-5xl` to `text-4xl`, and Today's headline from `text-6xl` to `text-5xl`. From
  400 px up they keep their size. (414·A-Calendar-1-december, 414·A-Insights,
  710·A-Today-1-countdown)
- Calendar's day numbers stay `text-lg` at every width, and the names in its marks sheet are
  `text-md` in two columns. (632·D-Calendar-1-recorded, 632·D-Key-1-busy)
- Only group headings are in capitals. (85·A-Settings, 85·A-Encounter)
- Center text in the focal area of Today and of the access screens. Align it to the start
  everywhere else. (85·A-Today-3-window, 253·C-Sign-in-1-default, 85·A-Dialog-delete)

### Radius

The larger the surface, the rounder its corners.

| Token          | Use it for                                                        | Source                                            |
| -------------- | ----------------------------------------------------------------- | ------------------------------------------------- |
| `rounded-full` | Buttons, the tab bar, switches, runs of calendar days             | 85·A-Today-3-window, 85·A-Calendar                |
| `rounded-5xl`  | The bottom corners of Today's blush area                          | 85·A-Today-3-window                               |
| `rounded-4xl`  | The top corners of a dialog sheet                                 | 85·A-Dialog-delete                                |
| `rounded-3xl`  | The top corners of a full-height sheet, the main card of a screen | 85·A-Day-saved, 85·A-Calendar                     |
| `rounded-2xl`  | Other cards                                                       | 85·A-Insights                                     |
| `rounded-xl`   | Logging tiles, Settings groups, panels inside a dialog sheet      | 85·A-Day-saved, 85·A-Settings, 85·A-Dialog-delete |
| `rounded-lg`   | Protection method tiles, the track of a segmented control         | 85·A-Encounter                                    |
| `rounded-md`   | The icon square on a logging tile                                 | 85·A-Today-3-window                               |
| `rounded-sm`   | The icon square in a Settings row, the box around an overlap      | 85·A-Settings, 343·A-Overlap-1-two-periods        |
| `rounded-egg`  | The egg behind the ovulation day in Calendar                      | 694·C-Calendar-6-ovulation-day                    |

### Shadow

| Token             | Use it for                                                                       | Source                                                |
| ----------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `shadow-card`     | Cards and unchosen tiles on the ground                                           | 85·A-Insights, 85·A-Day-saved                         |
| `shadow-control`  | Round header buttons                                                             | 85·A-Calendar                                         |
| `shadow-action`   | The primary action only, not the action in an alert                              | 85·A-Today-3-window                                   |
| `shadow-floating` | What floats over scrolling content: the tab bar, and an alert outside day detail | 85·A-Today-3-window, 253·C-Today-sign-in-again-failed |

Panels inside a sheet, the blush areas and the secondary action have no shadow.
(85·A-Dialog-delete, 85·A-Insights, 85·A-Today-4-passed)

### Motion

Motion explains what changed. Screens, sheets and opening content settle without overshoot; only
small controls bounce. (397·A-App-1-play)

Every motion is a spring with one of three speeds, and what disappears fades faster. The values are in
[motion-values.ts](apps/web/src/motion/motion-values.ts). Parts that move with CSS use the same springs
as classes, such as `duration-small ease-small`. The `bloom/motion-values` lint rule refuses any other
duration, spring or easing.

| Speed    | Use it for                                                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Small    | A new tab appearing, the tab pill, the day marker, content fading in below the calendar, closing a sheet, alerts and toasts leaving, small controls settling |
| Medium   | The month slide with everything that moves below it, protection methods opening and closing, alerts and toasts entering                                      |
| Large    | Opening and leaving Settings, opening a sheet                                                                                                                |
| Fade out | The old tab, and content that disappears below the calendar                                                                                                  |

- **Interrupting:** a new tap is always accepted while something moves, and motion continues from
  where it is. (397·A-App-1-play)
- **Waiting:** saves never wait for motion. With reduced motion every change is instant.
  (397·A-App-1-play)
- **Alerts and toasts** fade in while they drop a short way into place, and fade out where they are.
  What surrounds them does not wait for that. One that is leaving cannot be pressed or read, and a
  new one is a new message, announced again. (397·A-App-1-play, spec)
- **Settings** slides in from the right over the whole screen, tab bar included, while Today moves
  left, shrinks and dims. Going back reverses it. (397·A-App-1-play)
- **Back from Settings:** the back button goes back in history when Settings was opened from Today,
  and otherwise replaces Settings with Today. Bloom animates every way back, except when
  `PopStateEvent.hasUAVisualTransition` is true: then the browser already did. (397·A-App-1-play)
- **Two screens at once:** the outgoing screen is fixed to the viewport at its scroll position while
  the incoming one owns the page scroll, so neither jumps. (397·A-App-1-play)
- **Months in Calendar:** the days slide in the direction of time and the card's height follows.
  The calendar card clips them for the whole slide, and they fade as they leave and arrive.
  (397·A-App-1-play)
- **Below the calendar:** everything moves with the calendar's height. A changed day card dissolves
  from old to new while its height follows, and cards that come or go fade. The marks link dissolves
  to its new place when a card appears or disappears above it, so text never crosses text.
  (397·A-App-1-play)
- **Alerts and toasts** enter at medium and leave at small. ([#397](https://github.com/BraveHeart-tex/Bloom/issues/397))

Small controls and color changes use these curves:

| Token         | Use it for                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------- |
| `ease-squish` | What follows a press, changes color or slides. It lands with no bounce                          |
| `ease-bounce` | What springs back to rest, on `scale` only. It passes its end by a third of the way and returns |

- **Press:** a [Button](apps/web/src/ui/button.tsx) squishes to 95% in 90 ms and takes its
  `*-pressed` fill, one step darker. Released, it pops back in 300 ms on `ease-bounce`, while the
  fill fades in 140 ms on `ease-squish`. ([#360](https://github.com/BraveHeart-tex/Bloom/issues/360))
- With reduced motion only the fill changes, at once. A disabled button does not respond. (spec)
- A pressed fill needs room around its label. Line up a `link` Button with the text beside it
  through a negative margin, never by removing its padding.
  ([#360](https://github.com/BraveHeart-tex/Bloom/issues/360))
- **Placeholders** breathe between full and 55% opacity, 1.6 s each way on `ease-in-out`. With reduced
  motion they stay still. Content replaces them without a fade. (396·B-Today-pending)

## Components

### Where a component comes from

Take the first that fits:

1. A component in [apps/web/src/ui](apps/web/src/ui), imported as `#ui/<name>`.
2. shadcn's Base UI version, [added and trimmed](docs/agents/dependencies.md#adding-a-shadcn-component).
3. A [Base UI](https://base-ui.com/react/overview/quick-start) primitive, styled here.

Hand-build a control only when none of them fits, and state the reason in the pull request.

### Button

Use [Button](apps/web/src/ui/button.tsx). Its default size is for the main actions of a screen and
the stacked actions of a dialog sheet. (85·A-Today-3-window, #278)

**Done** in a sheet header and the actions in alerts and toasts are compact: shorter, in
`text-base`, and still as tall as the spec's touch target. Use the `compact` size.
(85·A-Day-saved, 85·A-Day-failed, 253·C-Today-sign-in-again-failed)

| Variant       | Use it for                                                                                                                        | Source                                                              |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `default`     | The one primary action, and the action in an alert                                                                                | 85·A-Today-3-window, 85·A-Day-failed                                |
| `destructive` | An action that erases data, named for what it erases                                                                              | 85·A-Dialog-delete, 343·A-Delete-1-question                         |
| `secondary`   | The other answer or a safer alternative, and **Done** on a full-height sheet                                                      | 85·A-Today-4-passed, 85·A-Dialog-delete, 85·A-Day-saved             |
| `outline`     | Adding one more entry to a list                                                                                                   | 85·A-Day-failed                                                     |
| `ghost`       | **Cancel** below other actions, and the quieter action below Today's primary one. When Cancel is the only button, use `secondary` | 85·A-Dialog-delete, 85·A-Dialog-conflict, 325·B-Today-2-end-unknown |
| `link`        | A small text action beside a heading or in a row, such as **Edit**, and **Record period** in day detail                           | 85·A-Day-saved, 85·A-Dialog-conflict, 513·G-Day-1-empty             |
| `google`      | **Continue with Google**, and nothing else                                                                                        | 253·C-Sign-in-1-default                                             |

- A plus sign leads an action that records or adds something, except a `link`, such as **Record
  period** in day detail. (85·A-Today-1-no-history, 85·A-Day-failed, 513·G-Day-1-empty)
- **Continue with Google** is the `google` variant, which is used for nothing else. It keeps
  Google's logo, white fill and grey outline, with a Nunito label, and never takes Bloom's nearest
  color: the variant sets the `google` fill, `google-border` outline and `google-foreground` label,
  and [access-screens.tsx](apps/web/src/app/access-screens.tsx) adds the logo. (U1,
  253·C-Sign-in-1-default)
- Going to another screen is a link, not a Button. Underline text links and **Edit**. The back link
  and a row that is a link as a whole have no underline. (85·A-Today-1-no-history,
  85·A-Dialog-conflict, 85·A-Settings)

### Cards and rows

- Group related rows in one `card` with `border` lines between them, not one card per row.
  (85·A-Settings, 85·A-Today-7-secondary)
- A row reads icon square, name, value, then a chevron if it opens something or a switch if it
  toggles. (85·A-Settings)
- A note that explains a group sits below its card, outside it. (85·A-Settings)
- **Your cycle** is the first Settings group. Each row ends in its value or "Not set", and no note
  explains it. The recorded average is the one line below the card, only while a cycle length is
  set. (606·A-Settings-1-not-set, 606·A-Settings-3-set)
- Never put a shadowed card inside another. Inside a sheet, use a flat `card-muted` panel.
  (85·A-Dialog-delete)

### Tiles

- Today opens logging from three tiles in one row: icon square above, one short label below. They
  are Flow, Symptoms and Mood. Flow has the Medium drops and Mood the Happy face, the same icons as
  in day detail. (325·B-Today-2-end-unknown, 513·G-Today-tiles)
- In day detail each field is one `card` and always open. Its choices are not cards: an icon with the
  label below, on a `card-muted` fill until chosen. The subject's color fills only a chosen one.
  (513·G-Day-1-empty, 513·G-Day-2-logged)
- Symptoms are two rows of three. Moods are two rows of four, like Flow, so the last row has no gap.
  (615·B-Day-1-empty)
- What refines a field sits in its card under a `border` line: Spotting under Flow, one severity line
  below both rows of Symptoms. That line has no pointer to a tile, because it names the symptom it
  edits. (615·B-Day-2-symptoms)
- Discharge textures are tiles two to a row: a round 40 px photo (`size-10`) with space around it, the
  label and a line that says what it is like. The text does the explaining: Sticky and Creamy look
  alike at this size, so their descriptions tell them apart. The two answers that replace the
  textures are a segmented control below. When a texture is not saved, the outline goes around the
  whole tile and the "!" takes the check badge's place. (616·A-Day-1-several, 616·A-Day-2-not-saved,
  616·A-Day-3-none-noticed)
- When enlarged text leaves a day-detail card less than `17rem` of content width, Flow, Symptoms and
  Mood take two tiles per row and Discharge one, and Spotting's control goes under its name. The two
  answers below the textures use `text-xs` there. (616·A-Day-4-enlarged,
  [#513](https://github.com/BraveHeart-tex/Bloom/issues/513),
  [#615](https://github.com/BraveHeart-tex/Bloom/issues/615))
- Protection methods are wider tiles, two to a row, with the icon before the label, under their
  group's heading. (85·A-Encounter, U1)
- A choice between two or three words is a segmented control, not tiles. (85·A-Encounter,
  516·S-Split-1-unanswered) Energy is the exception: a row of tiles, on `lilac` when chosen.
  (513·G-Day-5-discharge-several)

### Sheets

- Edit in a sheet over a dimmed screen, with a grabber at the top. (85·A-Day-saved)
- Day detail and the encounter form fill the height below the status bar on `background`, with
  the title and **Done** in the header. The encounter form
  adds **Cancel**, because its **Done** saves. (85·A-Day-saved, 85·A-Encounter, 561·B-Form-1-new)
- A question or a warning is only as tall as its content, on `card`, with full-width actions
  stacked at the bottom and **Cancel** last. (85·A-Dialog-delete, 253·C-Dialog-sign-out-offline)
- A sheet that asks for a date is such a question: it holds a month drawn like Calendar, one save
  action and **Cancel**. The month always takes six rows, so its arrows stay in place.
  (325·B-Record-period-1-default)
- A refusal or a failed save shows inside that sheet, between the month and the save action: a
  `card-muted` panel with a `destructive` outline, a "!", a headline and one supporting line. It
  has no control of its own. (325·B-Record-period-2-future, 325·B-Record-period-4-not-saved)
- A sheet with two dates shows them as two flat `card-muted` tiles above one month. The month
  changes the chosen tile. The line under the month holds a hint or one text action, and a refusal
  takes its place. (343·A-Period-1-add, 343·A-Period-3-edit, 343·A-Period-6-before-first)
- Such a sheet opens the question that erases its record from a `destructive` text action beside
  the title. Without room above Safari's toolbar, the gaps shrink and the text does not.
  (343·A-Period-3-edit, 343·A-Period-6-before-first-safari)
- A sheet that asks for a whole number holds the
  [NumberWheel](apps/web/src/app/number-wheel.tsx): the chosen number is heavier, sits in a
  `secondary` band and has its unit beside it. It saves only with **Save**. **Clear** is a text
  action beside the title, only while a number is set. (602·A-Length-2-choosing,
  602·A-Length-4-not-saved)
- A failed delete shows the same panel inside the question, and its `destructive` button becomes
  **Retry**. (343·A-Delete-2-not-deleted)
- In the overlap dialog every recorded period shares one lane of the timeline and has its own row.
  (85·A-Dialog-conflict, 343·A-Overlap-1-two-periods)
- Build it on the shared [Drawer](apps/web/src/ui/drawer.tsx), as in
  [settings.tsx](apps/web/src/app/settings.tsx): `size="full"` fills the height, the default is as
  tall as its content. It draws the grabber, the dimming and the motion, and a swipe down or a press
  outside closes it like **Cancel**. Day detail ignores a press outside, because its choices save by
  themselves, and stays open while a choice, **Retry** or **Undo** is running: **Done**, Escape and
  a swipe down work again once it finishes or fails. Closing after a failure discards the unsaved
  choice. `pnpm lint` rejects a native `<dialog>`. (spec)
- A period sheet stays open while its save or delete runs: **Cancel**, Escape, a swipe down and a
  press outside work again once it finishes or fails, and then discard the unsaved choice. It shows
  nothing new meanwhile. (spec)

### Alerts

- An alert is a `card` that floats over the open screen: a round icon, a headline of what
  happened, at most one supporting line, then one control. (85·A-Day-failed,
  253·C-Today-sign-in-again-failed)
- Its outline is `destructive` when something failed or was refused, and `butter-foreground` when
  there is no connection. (85·A-Day-failed, 253·C-Settings-sign-in-again-offline)
- The control is a `default` Button without a shadow when trying again can help, such as **Retry**.
  Otherwise it is a round `secondary` close button. (85·A-Day-failed,
  253·C-Today-sign-in-again-failed, 253·C-Today-sign-in-again-refused)
- It sits at the bottom, above the tab bar if there is one. On Settings it sits below the header.
  (253·C-Today-sign-in-again-failed, 253·C-Settings-sign-in-again-offline)
- In day detail an alert or the undo toast does not float. It sits in a band at the bottom with its
  own ground, below the scrolling content, and the control in use scrolls clear of the band.
  (513·G-Day-7-failed, 513·G-Day-8-undo, 513·G-Day-13-undo-refused)

### Icons

- Take interface icons from [icons.tsx](apps/web/src/ui/icons.tsx): rounded strokes in the
  current text color. (85·A-Settings, [#269](https://github.com/BraveHeart-tex/Bloom/issues/269))
- Symptom and method icons are duotone, a tinted fill with a rounded stroke. Every logging and method
  icon is literal and has one meaning. (U1, 85·A-Encounter)
- Lower back pain is a back with its spine and Leg pain is a leg, each with the bolt that Headache
  uses. (615·B-Day-1-empty)
- Flow counts drops: one for Light, a big and a small one for Medium, a big one with two small ones
  stacked on its right for Heavy. Drops are solid and upright on one baseline, and the big drop has
  one size. None is a crossed-out outline. (513·G-Day-1-empty)
- Energy is a battery whose fill level tells Low, Usual and High apart: a third, about half and
  nearly full. Its outline is `muted-foreground`. (513·G-Day-1-empty)
- A mood is a solid `mood-face` face with `butter-foreground` lines, on `mint` when chosen.
  (513·G-Day-2-logged) Sensitive has welling eyes and no tear, so that it differs from Sad. Mood
  swings is a happy face in front of a sad one. (615·B-Day-3-moods)
- An icon has a text label beside it. Only the round header buttons, the info button and an
  alert's close button stand alone, with an accessible name. (85·A-Today-3-window,
  85·A-Calendar, 253·C-Today-sign-in-again-refused, spec)

### Tab bar

- Today, Calendar and Insights keep the floating tab bar. Settings, sheets and the access
  screens have none. (85·A-Calendar, 85·A-Settings, 85·A-Day-saved, 253·C-Sign-in-1-default)
- Use the bar in [shell.tsx](apps/web/src/app/shell.tsx). A screen never draws its own.
  ([#269](https://github.com/BraveHeart-tex/Bloom/issues/269))
- The bar sits 16 px above the bottom edge, or the full bottom safe-area inset when that is larger:
  `--tab-bar-gap` in `app.css`. This replaces the bar's distance from the bottom edge in
  85·A-Today-3-window, 85·A-Today-3-window-safari, 85·A-Calendar and 85·A-Insights; the rest of
  those frames stands. (product owner, 2026-12-29,
  [#415](https://github.com/BraveHeart-tex/Bloom/issues/415))
- Choosing a tab crossfades the screens: the old one fades out in place while the new one fades in
  and rises slightly. The bar stays still and its pill slides under the icons and labels, also when
  interrupted. Going back between tabs moves the same way, unless the browser already animated it.
  With reduced motion both change at once. (397·A-App-1-play)

### Companion

- The companion is one drawn character. It appears on Today, on Insights while history is short,
  on the sign-in and access screens, and in Calendar, waving, on a selected day up to today with
  nothing entered. (85·A-Today-1-no-history, 85·A-Insights-min, 253·C-Sign-in-1-default,
  632·D-Calendar-2-only-today, 632·D-Calendar-10-empty-day)
- Its pose follows the screen's state and never reacts to logged data. (U1)
- While a period is late it hugs a heart. (710·A-Today-4-late)
- Use [Companion](apps/web/src/ui/companion.tsx). Its artwork is one SVG file per pose and keeps
  its own colors, which are not tokens.
  ([#254](https://github.com/BraveHeart-tex/Bloom/issues/254))

## Screens

- **Header:** Today shows the date and the round Settings button. Calendar and Insights show a
  large title. Settings shows a small centered title and a link back to Today.
  (85·A-Today-3-window, 85·A-Calendar, 85·A-Insights, 85·A-Settings)
- **Calendar's header** keeps the month, the year and both month controls on one line while they all
  fit. Otherwise the two controls move together to the end of the next line, never one alone, and the
  heading wraps only when it does not fit a full line. The header has no fixed height and is at least
  56 px high. (414·A-Calendar-1-december, 414·A-Calendar-2-long-month,
  414·A-Calendar-3-enlarged-text)
- **Access screens** (sign-in, its refused, failed and no-connection states, and access removed)
  have no header. The blush area holds the companion, then the message as a `text-5xl` headline,
  then at most one `text-lg` supporting line. **Continue with Google** sits below the blush area
  and is the only action. (253·C-Sign-in-1-default, 253·C-Sign-in-2-refused,
  253·C-Access-removed)
- **Opening:** a launch on Today opens on the blush area with a `card/75` disc where the companion
  goes, and a launch on any other path on the plain ground. After 1 second "Opening Bloom" appears as
  a `text-5xl` line. (396·B-Opening-1-start, 396·B-Opening-2-waiting, 396·B-Opening-3-link)
- **Placeholders:** while history is read, known text is real and the rest are shapes where the
  content will be: `muted` on `card` and the ground, `card/75` on `blush`. Cards, the blush area and
  the tab bar keep their place. (396·B-Today-pending, 396·B-Calendar-pending,
  396·B-Insights-pending)
- **Focal point:** each screen has one, and it comes first: Today's headline, the month, the
  average cycle. Everything below it is quieter. (85·A-Today-3-window, 85·A-Calendar,
  85·A-Insights, [Q52](docs/discovery/period-tracker.md#q52-approved-visual-principles-not-a-finalized-design-system))
- **One primary action:** a screen or sheet has at most one `default` Button, not counting the action
  in an alert. On Today it comes right after the focal area, above logging. Calendar, Insights and
  Settings have none.
  (85·A-Today-3-window, 85·A-Calendar, 85·A-Insights, 85·A-Settings)
- **Secondary estimates** come below the primary action, in one card, and never as the focal
  point. (85·A-Today-7-secondary, spec)
- **Spacing:** use the shared classes in `class-names.ts` for the page, header and content.
  Leave more space between sections than between a heading and its content.
  (85·A-Day-saved, 85·A-Settings)
- **Wide windows:** pages, access screens and sheets stay in one centered `max-w-2xl` column on
  `background`. There is no separate desktop layout. (product owner, 2026-12-25)
- **Safe areas:** use the inset and gap properties in `app.css`, never a fixed offset. The app
  does not draw the status bar that the frames show. (85·A-Today-3-window,
  [approval entry](https://github.com/BraveHeart-tex/Bloom/issues/85#issuecomment-7947049957))
- **iOS Safari** has the same content in the same order, closer together, with the tab bar above
  the browser's toolbar. (85·A-Today-3-window-safari)
- **Scrolling** content passes under the tab bar, and the last item can scroll clear of it.
  (85·A-Insights, spec)

## States

Every state carries a cue besides color: a shape, an icon or words. (spec)

| State                                       | Cue besides color                                                                                                                                                | Source                                                                                         |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Chosen tile in day detail                   | Check badge with a white rim at the top right corner, on the corner of the tile and off any photo. No outline, which looks like keyboard focus                   | 513·G-Day-2-logged, 616·A-Day-1-several                                                        |
| Chosen protection method tile               | `ring` outline, check badge and heavier label                                                                                                                    | 85·A-Encounter                                                                                 |
| Chosen segment                              | Raised segment and check                                                                                                                                         | 513·G-Day-2-logged, 616·A-Day-3-none-noticed                                                   |
| Chosen day in a date sheet                  | `ring` outline, check badge and heavier number                                                                                                                   | 728·A-Record-1-first-day                                                                       |
| Refused or unsaved day in a date sheet      | `destructive` outline and a "!" badge; a panel says why                                                                                                          | 728·A-Add-last-day-3-refused, 728·A-Edit-3-not-saved                                           |
| Chosen number on a wheel                    | Heavier number in a `secondary` band, with its unit beside it; not saved, a `destructive` outline and a "!" badge                                                | 602·A-Length-2-choosing, 602·A-Length-4-not-saved                                              |
| Chosen date tile in a sheet                 | `ring` outline on `card`; refused or unsaved, a `destructive` outline and a "!" badge                                                                            | 343·A-Period-3-edit, 343·A-Period-6-before-first, 343·A-Period-8-not-saved                     |
| Future day in a date sheet                  | Lighter number in `muted-foreground`; inside the band of chosen dates the number stays dark                                                                      | 728·A-Record-3-days-ahead                                                                      |
| Current tab                                 | Filled pill behind the icon and label                                                                                                                            | 85·A-Calendar                                                                                  |
| Switch                                      | Position of the knob                                                                                                                                             | 85·A-Settings                                                                                  |
| Disabled action                             | Flat fill. The unanswered choices above it show what is missing                                                                                                  | 516·S-Split-1-unanswered                                                                       |
| Saving                                      | Nothing for 1 second, then three dots and "Saving…" (spec)                                                                                                       | 513·G-Day-6-slow                                                                               |
| Saved                                       | The chosen answer, and "Saved" for screen readers; an **Undo** toast when one tap erases two or more answers (spec)                                              | 513·G-Day-8-undo                                                                               |
| Not saved                                   | "!" and "Not saved"; the failed tile or segment has a `destructive` outline and "!"; an alert names it and offers **Retry**                                      | 513·G-Day-7-failed, 374·D-Day-12-spotting-not-saved                                            |
| Undone                                      | Check and "Undone"; a refused undo is an alert with "!" and a close button                                                                                       | 374·D-Day-13-undone, 513·G-Day-13-undo-refused                                                 |
| Sign-in refused or failed over open history | Outlined alert with "!", a headline and one control                                                                                                              | 253·C-Today-sign-in-again-refused, 253·C-Today-sign-in-again-failed                            |
| Access screen that is not the first sign-in | The headline says what happened; the companion's pose and a round icon on it follow                                                                              | 253·C-Sign-in-2-refused, 253·C-Sign-in-3-failed, 253·C-Sign-in-4-offline, 253·C-Access-removed |
| No connection                               | Crossed-out signal icon and words                                                                                                                                | 253·C-Settings-sign-in-again-offline, 85·A-Dialog-delete                                       |
| Erased, kept                                | A cross or a check before each line, under a heading in words                                                                                                    | 85·A-Dialog-delete                                                                             |
| Selected day in Calendar                    | Solid disc                                                                                                                                                       | 632·D-Calendar-1-recorded                                                                      |
| Today's date                                | Solid disc while selected in Calendar. Otherwise a short line under the number, also in the week strip and the date sheets, and inside a strip, a band or a ring | 632·D-Calendar-10-empty-day, 728·A-Today-2-expected-today, 728·A-Record-4-empty                |

### Records and estimates

In Calendar, period days are light strips with a 1 px edge. Recorded days have a solid edge and estimated
days a dashed one, and nothing in Calendar is hatched. (694·C-Calendar-1-busy,
694·C-Calendar-2-ordinary)

The approved #632 Calendar frames still draw solid bands, hatching, the "?" and hollow drops in the
month. The marks below replace those. (#694)

The week strip on Today draws an expected period as the same empty strip with a dashed edge, with numbers in
`accent-foreground`. It stays open where the period goes on after the last day shown. Nothing in Bloom is
hatched. (728·A-Today-1-week, 728·A-Today-2-expected-today)

An estimate written as text, such as Today's headline or a row under "More estimates", has no
dashed edge. Its words mark it as an estimate. (85·A-Today-3-window, 85·A-Today-7-secondary, U1)

#### Calendar day marks

The marker of the selected day slides to a newly chosen day. A day number is white only where the
moving marker covers it, including the days it passes. (397·A-App-1-play)

| Days in Calendar               | Look                                                                                                                                                          | Source                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Recorded period                | Strip with an `accent-pressed` fill and a solid `primary` edge                                                                                                | 694·C-Calendar-2-ordinary                                                         |
| Recorded period, days ahead    | The same strip with a `card` fill, joined to the recorded days before it                                                                                      | 694·C-Calendar-9-ovulation-on-period                                              |
| Expected period                | Empty strip, dashed `primary` edge, numbers in `accent-foreground`                                                                                            | 694·C-Calendar-10-expected-day                                                    |
| Late expected start            | Empty strip of one day, dashed `past-estimate` edge, number struck through                                                                                    | 694·C-Calendar-4-late                                                             |
| Estimated ovulation            | Tilted `lilac` egg with a `lilac-foreground` edge behind the number; on a recorded or expected period day, a small egg below the number                       | 694·C-Calendar-6-ovulation-day, 694·C-Calendar-9-ovulation-on-period              |
| Estimated fertile window       | One band, `lilac` at 50%, dashed `lilac-foreground` edge, ending on the ovulation day; never on recorded or expected period days, and unnamed where not drawn | 694·C-Calendar-5-fertile-day                                                      |
| History gap                    | Dotted `muted-foreground` outline along each week                                                                                                             | 694·C-Calendar-1-busy                                                             |
| Spotting, other logs, intimacy | A `primary` drop, or else a `sky-foreground` dot, and an `intimacy` heart, under the number. A day with spotting has no dot                                   | 694·C-Calendar-1-busy, [#779](https://github.com/BraveHeart-tex/Bloom/issues/779) |
| Spotting possible              | Nothing in the month. A hollow drop with a `primary` outline in the card                                                                                      | 694·C-Calendar-10-expected-day                                                    |

#### Strips, sheets and wording

- In a date sheet, the chosen dates are a `secondary` band without an edge, 32 px high and open at week and
  month breaks. The chosen day keeps its ring, and the round end of the band marks the other date.
  (728·A-Record-1-first-day, 728·A-Record-2-last-day, 728·A-Change-last-day)
- When a day is refused, the band goes away and a 32 px `secondary` circle marks the other date. When a save
  fails, the band stays. (728·A-Add-last-day-3-refused, 728·A-Edit-3-not-saved)
- Another recorded period in the month of Add last day is Calendar's recorded strip.
  (728·A-Add-last-day-2-other-period)
- Consecutive days join into one strip, rounded only where it starts and ends. It stays open where the
  period goes on in the next week or month, on both sides of the break. (694·C-Calendar-1-busy,
  694·C-Calendar-3-next-month)
- Calendar has no key under the month. A link opens a sheet that names the marks of the shown month in
  words, in the groups "Recorded" and "Estimated". (694·C-Key-1-busy, 632·S-Calendar-past-none)
- The disc behind the selected day is `foreground`, and smaller inside a strip, a band, an egg or an
  outline. (694·C-Calendar-7-ovulation-today, 694·C-Calendar-9-ovulation-on-period, #694)
- The words are direct: "Period in 5 days", "Period 2 days late", "Around December 18". The full rules are
  in [predictions](docs/agents/predictions.md). "More estimates" names the section, and there is no
  Estimate badge. Frames approved before 2027-01-01 that show a range or "may start" are out of date.
  (#707, 85·A-Today-7-secondary)
- An average of recorded cycles is a record. Show it solid. (85·A-Insights, spec)

## Taste

What the product owner has liked and refused, as judgment for what the rules above leave open. At most
ten entries. While designing, the agent proposes a new or changed entry, and the product owner approves
it together with the design; past ten, it replaces one. **No** was rejected, **Yes** was accepted.

1. **Show a summary first.** Long lists open on request. No: every period and symptom date on the
   Insights page. Yes: the 3 latest periods, with the rest behind **See all**. (#584)
2. **Layout and visuals explain**, instead of the same words repeated in every row. No: "Started 29 days
   after the one before" under each period. Yes: a bar as long as the cycle, with one key. (#584)
3. **Fewer things on screen beats more.** No: "Counts only the days you logged each symptom." under a
   list of counts. Yes: the list without it. (#584)
4. **Logging shows its choices as open cards**, not collapsed sections. No: sections that open one at a
   time. Yes: a card for each field, always open. (#513)
5. **An important action has a way in where people notice the problem**, not only inside a day. No:
   marking incomplete history only from day detail. Yes: also under an empty past month on Calendar.
   (#516)
6. **Copy is short, warm and simple:** never robotic, wordy or easy to misread. No: "Missing a period?"
   Yes: "Don’t remember the dates?" (#516)
7. **Icons clearly mean what they show**, have some personality and stay neatly aligned. No: one heart
   for both Fertile window and Sexual activity. Yes: a sprout for Fertile window. (#685)
8. **Familiar patterns from popular trackers** beat clever new ones.
9. **A late period looks calm.** No: a worried Bloom. Yes: Bloom hugging a heart. (#710)
10. **Calendar marks are soft.** No: solid rose circles or strips for period days. Yes: a light pink
    strip with a solid edge, empty and dashed when expected. (#694) Yes: dates being chosen are a soft band without an
    edge. (#728)

## Don'ts

- Don't add a second accent color or a second typeface. (U1)
- Don't put two `default` Buttons on one screen, apart from the one in an alert.
  (85·A-Today-4-passed, 253·C-Today-sign-in-again-failed)
- Don't use hatching, dashes or an "Estimate" badge as decoration or on recorded data. (U1)
- Don't show a state by color alone. (spec)
- Don't make a control's touch area smaller than the spec allows, even where a frame draws the
  control smaller, as with switches and **Edit**. (spec, 85·A-Settings, 85·A-Day-saved)
- Don't use middle dots or dashes to separate text. (spec)
- Don't add sparkles or other decoration to icons. (U1)
- Don't make the companion react to what someone logged. (U1)
- Don't build a dark look. The frames are light only.
  ([#269](https://github.com/BraveHeart-tex/Bloom/issues/269))
- Don't keep a shadcn component's default look. It is starting code, not the design. (spec)
- Don't let motion delay saving or ignore reduced motion. (spec)
