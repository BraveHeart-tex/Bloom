# Design

How a Bloom screen's design is drawn, approved and handed to the tickets that build it. The
[`design-ticket`](../../.agents/skills/design-ticket/SKILL.md) and
[`design-handoff`](../../.agents/skills/design-handoff/SKILL.md) skills follow these rules: the first
ends at approval, the second starts from its [handoff file](design-handoff.md). The
approved visual direction is in the
[U1 record](../discovery/period-tracker.md#u1-visual-direction-and-remaining-spec-choices);
behavior and copy contracts are in the [spec](../spec/presentation.md#presentation-contracts). A design
draws them and never changes them: a design that needs a behavior change escalates it.

## Design tickets

Work needs a design ticket first when its look needs the product owner's approval and no
approved frame covers it: a new screen, state, dialog or component treatment. A build ticket
that only reuses approved frames needs none.

- Title `Design: <flow>`, Executor `coding agent with product-owner approval`, written from the
  [design-ticket template](../../.agents/skills/design-ticket/templates/design-ticket.md) and
  created with `pnpm issue:create --state ready-for-human`, blocking each build ticket it feeds.
- It owns the design, its approval and the frame citations in its build tickets. The build
  tickets own building the frames.
- [#15](https://github.com/BraveHeart-tex/Bloom/issues/15) (U1 visual concepts) is the worked
  example.

## Canvas

Each design ticket has one claude.ai Design canvas, titled `Bloom #<n> <topic>`, private to the
product owner. Canvas content uses synthetic data only
([content rule](evidence.md#content-rule)).

- **Pages.** One page per review round (`round1`, `round2`, …) shows the directions side by
  side: one row per direction under a title note `Direction <L> "<name>"`, a sticky with its
  pitch and trade-offs, and one recommendation sticky naming a single direction with its
  reasons. After the pick, the page `approved`, named `Direction <L> · all states`, holds the
  winner's frame for every listed state. Round pages stay as the record; only `approved` is
  citable.
- **Frames.** Artboards of 402x874 CSS px in portrait, the
  [primary visual viewport](../spec/presentation.md#presentation-contracts), at
  `project/<L>-<Screen>-<state>.dc.html`: the direction letter, the screen and the state in
  kebab case, such as `A-Today-3-window`. A state every direction shares uses `S` for the
  letter. Where the installed app and iOS Safari differ (safe-area insets, the browser
  toolbar), add the Safari variant with a `-safari` suffix. The artboard title reads
  `<Screen> <k> · <state>`.
- **Material.** [DESIGN.md](../../DESIGN.md) for the visual rules, earlier approved frames (read
  their `.dc.html` from their canvas), and the production tokens and primitives it names. New
  work extends the approved direction; a new direction needs the product owner's ask.
- **Every frame** carries a non-color cue for its state, copy from the spec's contracts, and
  text and indicator colors at WCAG 2.2 AA (4.5:1 text, 3:1 large text and non-text),
  computed for every new color pair. Buttons and links are at least 44x44 CSS px.
- **Rendered before review.** `pnpm design:check <dir>` renders each frame in WebKit and fails on
  cut-off text, small targets and low contrast. It notes each color, shadow and corner radius
  without a token, for the [token decisions](#approval). The agent opens every screenshot before the
  product owner sees a round or the approved page. Frames and screenshots stay outside the
  repository.

## Lab

This section applies only to tickets that name the design lab, starting with
[#398](https://github.com/BraveHeart-tex/Bloom/issues/398), until
[#432](https://github.com/BraveHeart-tex/Bloom/issues/432). Every other design ticket uses the
[canvas](#canvas). For a lab ticket, this section replaces the canvas, its file names and its file
hashes; the rules for material, copy, contrast, approval and citations still apply.

`apps/web/lab/` is a development-only Vite page. `pnpm lab` starts it on this machine only, and lint
refuses an import of it in `apps/web/src/`.

- **Frame.** One small TSX module per state, `apps/web/lab/<n>/<L>-<Screen>-<state>.tsx`, built from
  the production components and `app.css` tokens. `ShellFrame` puts a screen in the production shell. A
  draft may use plain markup for what no component covers yet. Never copy a token or a font, and never
  add a prop to a production component for the lab.
- **ID.** `<n>·<L>-<Screen>-<state>`, written out as a literal key in `apps/web/lab/registry.ts`,
  under its direction. Each direction has a letter, a name, a pitch and its trade-offs. `S` is the
  letter of a direction that holds the shared states.
- **Fixture.** Synthetic data only, built with `accountWith` in `apps/web/lab/fixtures.ts` or typed
  against the interface the screen takes. The date is part of the fixture. A frame reads no clock,
  storage or network. Every save in a frame fails, because nothing is stored.
- **Overview.** `/?ticket=<n>` shows the ticket's directions side by side, each frame in its own
  402x874 viewport.
- **Presets.** `/?frame=<ID>` shows one frame filling the screen, with the device's own safe areas.
  `&size=` takes `402x874`, `360x800` or `800x360`. `&safe-area=` takes `installed`, `none` or
  `safari`, which has no insets and, with a size, loses the height of Safari's bars. A size or a safe
  area is never a second frame file. The landscape insets and Safari's height in landscape are
  approximations: check them on a device.
- **Check.** Run `pnpm lab:check <n>` after each round of changes and before asking for review. It
  fails on cut-off text, small targets, low contrast and overlapping content, and notes each value
  without a token. **Open only the paths it prints**, once each: `unchanged` and `failed` frames have
  none, so fix a failure from its text. The first run in which every frame passes prints one half-size
  sheet per direction, and later runs print a crop of what changed. For a thin border, small text or an
  icon, `pnpm lab:check <n> --zoom <frame> <element>` captures that one element. Never take your own
  screenshots of the lab. Only the first 874 px of a frame are captured and compared, so `unchanged`
  says nothing about what is below: open that with `--zoom`. A layer meant to cover content is fixed
  or sticky and has a background.
- **Compare.** `pnpm lab:compare <n>` proves that the built screens still look like the approved design.
  It renders every frame of design ticket `<n>` in the working tree and at the approval commit in
  `handoff.json`, over the full height of the page and of any drawer that scrolls, and never touches
  the checkout. **A match needs no image:** it prints `match` and there is nothing to open. A note
  names scrolled content it could not compare; check that part yourself. **Open every mismatch it reports**, once
  each: one crop of the area that differs, approved on the left and built on the right. Fix it, or
  settle it on the ticket as a token or scope decision; the command accepts no difference. A frame
  missing from either side fails. Both sides use the installed packages, so a look that only a
  dependency update changed is not found.
- **Phone.** `pnpm lab:phone` builds the lab and serves only that build on the local network. Open
  the printed network address on a phone on the same network, and stop the command after the review.
  Run it again to show a change. `pnpm lab` refuses `--host`, because the development server would
  offer the whole workspace.
- **Approval commit.** Commit the approved frames and push the commit before recording the approval.
  The approval names its full SHA, not file hashes. After the squash merge, fetch it with
  `git fetch origin <full SHA>`.
- **Handoff file.** `apps/web/lab/<n>/handoff.json` ([fields and check](design-handoff.md)), added in a
  later commit than the approval commit it names.
- **Before the merge.** Delete the rejected directions and their registry entries. They stay in the
  branch's history.
- **After the build.** The build ticket switches each screen's main frame to the production screen with
  synthetic data and deletes the other frames, with their entries under `frames` in `handoff.json`.
  Then `pnpm lab:compare <n>` passes.

## Frame IDs

A frame ID is `<n>·<stem>`: the design ticket's number, a middle dot, and the artboard's file
name without `.dc.html`. `15·A-Today-3-window` is `A-Today-3-window.dc.html` on #15's approved
page. Link a frame as `<canvas URL>#artboard-<stem>` and a page with the `#page-…` link the
canvas gives.

Approved frames are frozen. A change to one is a new design ticket, whose approved frame gets
that ticket's number and names the frame it supersedes; build tickets citing the old ID move to
the new one in the same rescope.

## Approval

- **Entry.** The approval is an evidence entry on the design ticket, posted with
  `pnpm evidence:post <n> --from <file>` from the
  [approval template](../../.agents/skills/design-ticket/templates/approval-entry.md): the
  direction picked and the ones compared, the canvas URL and version, every approved frame
  with its non-color cue, contrast values, the token decisions, the decisions made in review and
  what was not verified. Its commit is the `origin/main` head the design was drawn against. A
  design that counts toward U1 also posts the gate link with `--gate U1 --item <i>`
  ([where to post](evidence.md#where-to-post)).
- **Token decisions.** Before asking for approval, each value `pnpm design:check` reports without
  a token moves to an existing token, gets a named new token, or is recorded as an accepted
  difference with its reason, such as the device's own black camera cutout. The entry lists each
  decision. The build ticket adds a new token to `app.css` and lists an accepted difference under
  [Known differences](#state-setup).
- **Decisions.** A decision that settles a spec choice or refines copy is rewritten in place
  at its rule in the spec or discovery docs, as `docs(#<n>): …`, pushed and green before the
  ticket closes ([verification](verification.md#validation-order)).
- **Frame table.** The design ticket's description gains an `## Approved design` section from
  the [frame table template](../../.agents/skills/design-ticket/templates/approved-design.md):
  every approved frame by ID with what it shows and the SHA-256 of its file
  ([changing scope](tickets.md#changing-scope)). The hashes and the canvas version come from one
  `list_files` reply at approval, so a later save of the canvas cannot pass for what was approved.
- **Closing.** With no commit, `pnpm issue:finish <n> --existing-evidence <approval URL>`. With
  a decisions commit, its PR declares the ticket and its `## Evidence` links the approval
  entry, and closeout closes it on merge ([closing](tickets.md#closing)).

## Data needs

Every frame rule shows something the app must know or do: "Today 3: the possible-start window
dates from P1". Before writing build tickets, match each to the domain function, local
command or query, or spec rule that supplies it, or to the criterion of the ticket that will.
A need nothing supplies becomes a criterion on its owning ticket, a ticket of its own, or a
question for the product owner. Post the table (need, frames, met by) as a comment on the
design ticket.

## Citations

A ticket that builds approved frames has a `## Frames` section from the
[Frames template](../../.agents/skills/design-ticket/templates/frames.md): one row per frame it
owns, with the test or visual review that proves it, its [state setup](#state-setup) and its known
differences. Every approved frame has exactly one owning ticket. Its criteria cite the frames they
prove by ID. `pnpm ticket:lint` rejects a frame under `## Frames` that no criterion cites, and
any mention of approved frames or concepts that names no frame ID.

### State setup

These columns of a `## Frames` table say how to reach each frame's state, and which differences
from the frame are accepted:

| Column | Value |
| --- | --- |
| Account | `none`, `open` or `revoked`: the account on the device |
| Session | `signed-in`, `signed-out` or `revoked`: what the session status request answers |
| Connection | `online` or `offline`: the connection when the app loads |
| URL | a path starting with `/`, such as `/?sign-in=failed` |
| Data | `none`, or the synthetic history, reference date and settings, such as "two eligible cycles" |
| Action | `none`, or the [steps](#frame-check) that reach the state, such as `tap "Sign out"` |
| Known differences | `none`, or each accepted difference between the frame and the app, such as "content sits 62 px higher in a Safari tab, which has no safe-area insets" |

An expired session is Account `open` with Session `signed-out`. The app learns it only from an
answer, so a state that loses the connection afterwards, such as
253·C-Settings-sign-in-again-offline, is Connection `online` with `go offline` as a step in Action.

The `-safari` suffix of a frame ID already says that the frame shows Safari, so no column repeats
it. `pnpm ticket:lint` rejects a missing or unknown value, a table that lacks one of these columns
and a frame that is in no table row. A table with a `State setup` column is the old format, which
existing tickets keep; its setup is not checked.

### Frame outline

`pnpm frames:outline <dir>` prints the `.dc.html` frames in a folder as short text, so read a screen
with it before a build instead of opening the HTML. Copy, names and styles are complete, and each
color, corner radius and shadow is followed by the tokens it equals. An svg is only its size and a
fingerprint of its drawing: open the file for the paths of a new icon or pose. `--help` explains the
format. The outline says how to build a screen, not whether the app matches it, which the
[frame check](#frame-check) shows.

### Frame check

`pnpm frames:check <n> <dir>` puts the built app in the state of each row of build ticket `<n>` and
saves one sheet per frame, with the frame and the app side by side. `<dir>` holds the frames'
`.dc.html` files, saved from the canvas with the canvas tool, outside the repository. Open every
sheet: the command does not judge the difference.

- **Action steps** are separated by `;`, as in `go offline; tap "Continue with Google"`:
  - `go offline` and `go online` change the connection of the open app.
  - `tap "<accessible name>"` taps the one control with exactly that name, in the topmost sheet when
    one is open.
- **Data** is `none` or these parts, separated by `; `:
  - `one period November 20 to 24, 2026`, or `one period November 28 to December 2, 2026`
  - `one period from December 19, 2026, last day unknown`
  - `today is December 22, 2026`: noon on the device's clock
  - `December 5, 6, 11 and 15 have Calm logged`, or `December 10 has Spotting noticed and Calm logged`,
    after the `today is` part, which gives its year. `Calm`, `Spotting noticed` and
    `every field` are the answers it can log
  - `a period from December 19 is recorded in another tab once the sheet is open`, after the
    `today is` part, which gives its year
  - `December 5 changes in another tab once Headache is saved`, after the `today is` part. The
    other tab changes and restores Energy to advance the day’s revision with the same visible answers.
  - `the save fails`: storage refuses every new or changed period or day
  - `the save fails once Light is saved`: the same, from the end of the tap on that name
  - `the save does not finish`: storage never answers a save
  - `the delete fails`: storage refuses to delete any period
- **A `-safari` frame** shows the app without insets, in the space between Safari's status bar and
  toolbar.
- **Refused before anything renders**, naming the frame and the value: a file whose SHA-256 is not
  the one under `## Approved design`, a table without the state setup columns, a missing or unknown
  value, any other Action step and any other Data. The first ticket that builds a frame with such a
  state extends the command.
- **Captured once the app is ready:** its requests, local reads and saves are finished and rendered,
  and its fonts are loaded. A frame whose app is not ready within 5 s fails, naming what it waits for.
- **Never a difference in the app:** the frame draws the phone's status bar, and a canvas
  upload shows as a box labelled "upload".
