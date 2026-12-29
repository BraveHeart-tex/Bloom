# Canvas frames

The only rules for designs drawn on a claude.ai Design canvas. They apply to a design whose product
owner asked for a canvas by name, and to a ticket that cites a frame approved on one, such as
[#422](https://github.com/BraveHeart-tex/Bloom/issues/422). Every other design follows
[Design](design.md), whose rules for design tickets, decisions, data needs and citations also hold here.

**Remove this file** once no open ticket cites a canvas frame and no canvas design is in progress. A
ticket cites one when its body has a frame ID `<n>·…` whose `apps/web/lab/<n>/handoff.json` does not
exist. The same change removes what only canvas frames use: `pnpm design:check`, `frames:check` and
`frames:outline`, the `approval-entry.md`, `approved-design.md` and `frames.md` templates in
`design-ticket`, the `canvas` source in the handoff contract, and every link to this file.

## Drawing on a canvas

[`design-ticket`](../../.agents/skills/design-ticket/SKILL.md) runs with these replacements:

- **Canvas.** One claude.ai Design canvas for each ticket, created from the Design type, titled
  `Bloom #<n> <topic>` and private to the product owner. It uses synthetic data only
  ([content rule](evidence.md#content-rule)). The reply to `create_from_type` carries the type's
  instructions; for a canvas that already exists, read them once before the first write.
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
- **Earlier approved frames.** Fetch them in one `read_file` call with `paths`, which saves them to
  disk outside the repository, and read them with the [frame outline](#frame-outline). Never print a
  whole frame or fetch it again.
- **Rendered before review.** With the page's `.dc.html` files in one folder outside the repository,
  run `pnpm design:check <dir>` in place of `pnpm lab:check`. It fails on cut-off text, small targets
  and low contrast, and notes each value without a token. Open every new or changed screenshot it
  prints before the product owner sees a round or the approved page, and none you already inspected.
- **Approval.** Send the link of the `approved` page. On approval, before any other canvas write, call
  `list_files` once: its reply has the canvas version and the `sha256` of each `project/<stem>.dc.html`.

## Handing off a canvas design

[`design-handoff`](../../.agents/skills/design-handoff/SKILL.md) runs with these replacements:

- **File.** `/tmp/bloom-issue-<n>/handoff.json`, whose `approval.source` has kind `canvas`. Its version
  and hashes come from the one `list_files` reply at approval, never from a later listing, so a later
  save of the canvas cannot pass for what was approved.
- **Paperwork.** `pnpm design:handoff` refuses a canvas design. Fill
  [approval-entry.md](../../.agents/skills/design-ticket/templates/approval-entry.md),
  [approved-design.md](../../.agents/skills/design-ticket/templates/approved-design.md) with each
  file's SHA-256, and [frames.md](../../.agents/skills/design-ticket/templates/frames.md) with each
  frame's `setup`.
- **Links.** A frame is `<canvas URL>#artboard-<stem>`, and `15·A-Today-3-window` is
  `A-Today-3-window.dc.html` on #15's approved page. A page has the `#page-…` link the canvas gives.
- **Closing.** Without a decisions commit there is no PR:
  `pnpm issue:finish <n> --existing-evidence <approval URL>`.

## Building and reviewing canvas frames

- **Before the build,** save the frames' `.dc.html` files from the canvas to
  `/tmp/bloom-issue-<n>/frames` and read every page of
  `pnpm -s frames:outline /tmp/bloom-issue-<n>/frames` instead of the HTML.
- **After the build,** when the `## Frames` table has the state setup columns (Account, Session, …), run
  `pnpm frames:check <n> /tmp/bloom-issue-<n>/frames`, on the affected frames only when possible. Open
  every sheet it prints and fix each difference that is not under Known differences. Record the frame
  inputs and the verdict in the PR's `## Evidence`, so the review can reuse them.
- **In a review,** when the table has those columns, save the files the same way and run
  `pnpm --dir <worktree> frames:check <n> <folder>`, with an absolute folder, in a detached worktree at the PR's head commit. Share that worktree with a
  [mutation](../../.agents/skills/pr-review/SKILL.md#judging-that-a-test-goes-red) when the review needs
  one. Open every sheet. A difference that is not under Known differences is a finding, and a sheet you
  could not make or open goes under `Not checked:`. Record the reviewed `HEAD` SHA and the frame input
  paths. In a [second review](../../.agents/skills/pr-review/second-review.md), its frame rule can skip
  this.
- **A table without those columns** is the old format, which `frames:check` refuses. Skip the check
  after the build and in the review, and prove each frame as its Proof column says.

## Frame outline

`pnpm frames:outline <dir>` prints the `.dc.html` frames in a folder as short text, so read a screen
with it before a build instead of opening the HTML. Copy, names and styles are complete, and each
color, corner radius and shadow is followed by the tokens it equals. An svg is only its size and a
fingerprint of its drawing: open the file for the paths of a new icon or pose. `--help` explains the
format. The outline says how to build a screen, not whether the app matches it, which the
[frame check](#frame-check) shows.

## Frame check

`pnpm frames:check <n> <dir>` puts the built app in the state of each row of build ticket `<n>` and
saves one sheet per frame, with the frame and the app side by side. `<dir>` holds the frames'
`.dc.html` files, saved from the canvas with the canvas tool, outside the repository. Open every
sheet: the command does not judge the difference.

- **Action steps** are separated by `;`, as in `go offline; tap "Continue with Google"`:
  - `go offline` and `go online` change the connection of the open app.
  - `wait 1 second` moves the page's clock by 1 second, in a frame whose Data sets that clock: a
    `today is` part or an account that does not finish opening.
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
  - `the history does not finish reading`: storage never answers a history read
  - `the account does not finish opening`: storage never answers when the app opens it, and the
    page's clock stands still. With the Action `none` the frame is captured inside the first second,
    however long the check takes to get ready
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
