# Design

How a Bloom screen's design is drawn, approved and handed to the tickets that build it. The
[`design-ticket`](../../.agents/skills/design-ticket/SKILL.md) and
[`design-handoff`](../../.agents/skills/design-handoff/SKILL.md) skills follow these rules: the first
ends at approval, the second starts from its [handoff file](design-handoff.md). The
approved visual direction is in the
[U1 record](../discovery/period-tracker.md#u1-visual-direction-and-remaining-spec-choices);
behavior and copy contracts are in the [spec](../spec/presentation.md#presentation-contracts). A design
draws them and never changes them: a design that needs a behavior change escalates it.

**Copy.** The spec owns what copy must say and must never say. The design ticket owns the exact words, and
the approved words go back into the spec at handoff ([decisions](#approval)).

A good screen passes the [design checklist](../../.agents/skills/design-ticket/checklist.md).

Designs are drawn in the [lab](#lab). Use a claude.ai Design canvas only when the product owner asks
for it by name. Canvas designs, and tickets that cite a frame approved on a canvas, follow
[Canvas frames](design-canvas.md). A frame `<n>·<stem>` is a lab frame when
`apps/web/lab/<n>/handoff.json` exists, and a canvas frame otherwise.

## Design tickets

Work needs a design ticket first when its look needs the product owner's approval and no
approved frame covers it: a new screen, state, dialog or component treatment. A build ticket
that only reuses approved frames needs none.

- Title `Design: <flow>`, Executor `coding agent with product-owner approval`, written from the
  [design-ticket template](../../.agents/skills/design-ticket/templates/design-ticket.md) and
  created with `pnpm issue:create --state ready-for-human`, blocking each build ticket it feeds.
- It owns the design, its approval and the frame citations in its build tickets. The build
  tickets own building the frames.
- [#398](https://github.com/BraveHeart-tex/Bloom/issues/398) (Calendar log markers) is the worked
  example.

## Lab

`apps/web/lab/` is a development-only Vite page. `pnpm lab` starts it on this machine only, and lint
refuses an import of it in `apps/web/src/`.

### Drawing frames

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
- **Material.** Start from the production screen, with [DESIGN.md](../../DESIGN.md) for the visual
  rules. New work extends the approved visual direction; a new one needs the product owner's ask. One
  direction in a round may be a **redesign**: it rearranges the whole target screen, approved parts
  included, for a better hierarchy. Its pitch starts with "Redesign" and names the
  [frames it would supersede](#frame-ids).
- **Every frame** carries a non-color cue for its state, copy that meets the spec's contracts, and text and
  indicator colors at WCAG 2.2 AA (4.5:1 text, 3:1 large text and non-text), computed for every new
  color pair with `pnpm design:contrast`. Buttons and links are at least 44x44 CSS px. The size is the
  [primary visual viewport](../spec/presentation.md#presentation-contracts), 402x874 in portrait.
- **Rounds.** Each review round is a commit on the ticket's branch. The first draws only the main
  screen of each direction, and the other states follow the pick. Requested changes edit the frames in
  place, so a frame keeps its ID.

### Viewing frames

- **Navigation.** The root lists every registered ticket by number and title. Ticket overviews and
  unknown ticket or frame URLs link back with “All tickets” using `./`, on the current origin.
  Navigation fits a 360 CSS px viewport; standalone frames have no navigation chrome.
- **Overview.** `/?ticket=<n>` shows the ticket's directions side by side, each frame in its own
  402x874 viewport.
- **Presets.** `/?frame=<ID>` shows one frame filling the screen, with the device's own safe areas.
  `&size=` takes `402x874`, `360x800` or `800x360`. `&safe-area=` takes `installed`, `none` or
  `safari`, which has no insets and, with a size, loses the height of Safari's bars. A size or a safe
  area is never a second frame file. The landscape insets and Safari's height in landscape are
  approximations: check them on a device.
- **Phone.** `pnpm lab:phone` builds the lab and serves only that build on the local network. Open
  the printed network address on a phone on the same network, and stop the command after the review.
  Run it again to show a change. `pnpm lab` refuses `--host`, because the development server would
  offer the whole workspace.

### Lab check

Run `pnpm lab:check <n>` after each round of changes and before asking for review. It
fails on cut-off text, small targets, low contrast and overlapping content, and notes each value
without a token. **Open only the paths it prints**, once each: `unchanged` and `failed` frames have
none, so fix a failure from its text. The first run in which every frame passes prints one half-size
sheet per direction, and later runs print a crop of what changed. For a thin border, small text or an
icon, `pnpm lab:check <n> --zoom <frame> <element>` captures that one element. Never take your own
screenshots of the lab. Only the first 874 px of a frame are captured and compared, so `unchanged`
says nothing about what is below: open that with `--zoom <frame> main`, which captures the whole
page. A layer meant to cover content is fixed or sticky and has a background.

### Comparing with the build

`pnpm lab:compare <n>` proves that the built screens still look like the approved design.
It renders every frame of design ticket `<n>` in the working tree and at the approval commit in
`handoff.json`, over the full height of the page and of any drawer that scrolls, and never touches
the checkout. **A match needs no image:** it prints `match` and there is nothing to open. A note
names scrolled content it could not compare; check that part yourself. **Open every mismatch it reports**, once
each: one crop of the area that differs, approved on the left and built on the right. Fix it, or
settle it on the ticket as a token or scope decision; the command accepts no difference. A frame
missing from either side fails. Both sides use the installed packages, so a look that only a
dependency update changed is not found.

### Approval commit and handoff file

- **Approval commit.** Commit the approved frames and push the commit before recording the approval.
  The approval names its full SHA, not file hashes. After the squash merge, fetch it with
  `git fetch origin <full SHA>`.
- **Handoff file.** `apps/web/lab/<n>/handoff.json` ([fields and check](design-handoff.md)), added in a
  later commit than the approval commit it names.
- **Before the merge.** Delete the rejected directions and their registry entries. They stay in the
  branch's history.

### After the build

The build ticket switches each screen's main frame to the production screen with
synthetic data and deletes the other frames, with their entries under `frames` in `handoff.json`.
Then `pnpm lab:compare <n>` passes.

## Frame IDs

A frame ID is `<n>·<stem>`: the design ticket's number, a middle dot, and the frame's file name
without its extension. `414·A-Calendar-1-december` is
`apps/web/lab/414/A-Calendar-1-december.tsx`. Link a frame as that file at the approval commit.

Approved frames are frozen. A change to one is a new design ticket, whose approved frame gets
that ticket's number and names the frame it supersedes. Until the product owner approves it, the old
frame stays as approved, also when a redesign is under review. Build tickets citing the old ID then move
to the new one in the same rescope.

## Approval

- **Entry.** The approval is an evidence entry on the design ticket, written by
  `pnpm design:handoff <n>` and posted with `pnpm evidence:post <n> --from <file>`: the direction
  picked and the ones compared, the approval commit, every approved frame with its non-color cue,
  contrast values, the token decisions, the decisions made in review and what was not verified. A
  design that counts toward U1 also posts the gate link with `--gate U1 --item <i>`
  ([where to post](evidence.md#where-to-post)).
- **Token decisions.** Before asking for approval, each value `pnpm lab:check` reports without
  a token moves to an existing token, gets a named new token, or is recorded as an accepted
  difference with its reason, such as the device's own black camera cutout. The entry lists each
  decision. The build ticket adds a new token to `app.css` and lists an accepted difference under
  [Known differences](#state-setup).
- **Decisions.** A decision that settles a spec choice or the words of copy is rewritten in place
  at its rule in the spec or discovery docs, as `docs(#<n>): …`, pushed and green before the
  ticket closes ([verification](verification.md#validation-order)).
- **Frame table.** The design ticket's description gains the `## Approved design` section the same
  command writes: every approved frame by ID with what it shows, and the approval commit
  ([changing scope](tickets.md#changing-scope)).
- **Closing.** The PR that merges the approved frames declares the ticket, its `## Evidence` links the
  approval entry, and closeout closes it on merge ([closing](tickets.md#closing)).

## Data needs

Every frame rule shows something the app must know or do: "Today 3: the expected period
dates from P1". Before writing build tickets, match each to the domain function, local
command or query, or spec rule that supplies it, or to the criterion of the ticket that will.
A need nothing supplies becomes a criterion on its owning ticket, a ticket of its own, or a
question for the product owner. Post the table (need, frames, met by) as a comment on the
design ticket.

## Citations

A ticket that builds approved frames has the `## Frames` section that `pnpm design:handoff` writes:
one row per frame it owns, with the test or visual review that proves it, its [state
setup](#state-setup) and its known differences. Every approved frame has exactly one owning ticket.
Its criteria cite the frames they prove by ID. `pnpm ticket:lint` rejects a frame under `## Frames`
that no criterion cites, and any mention of approved frames or concepts that names no frame ID.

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
| Action | `none`, or the [steps](design-canvas.md#frame-check) that reach the state, such as `tap "Sign out"` |
| Known differences | `none`, or each accepted difference between the frame and the app, such as "content sits 62 px higher in a Safari tab, which has no safe-area insets" |

An expired session is Account `open` with Session `signed-out`. The app learns it only from an
answer, so a state that loses the connection afterwards, such as
253·C-Settings-sign-in-again-offline, is Connection `online` with `go offline` as a step in Action.

`pnpm ticket:lint` rejects a missing or unknown value, a table that lacks one of these columns
and a frame that is in no table row. A table with a `State setup` column is the old format, which
existing tickets keep; its setup is not checked.
