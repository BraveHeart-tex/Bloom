---
name: design-ticket
description: Run a Bloom design ticket from directions on a Design canvas to product-owner approval. Use for a design ticket, design directions, a design review round or design approval.
user-invocable: true
---

This skill ends when the product owner approves a page on the ticket's Design canvas and the
approval is saved to `handoff.json`. The approval entry, frame table and build tickets are
[design-handoff](../design-handoff/SKILL.md)'s, in a fresh session without the design screenshots
in context. You act as the designer. The rules (canvas pages, frame names and IDs, approval) are in
[docs/agents/design.md](../../../docs/agents/design.md); read it once. Invoked without a design
ticket: ask what to design. Work that needs approval and has no design ticket gets one first,
from [templates/design-ticket.md](templates/design-ticket.md) and `pnpm issue:create --state
ready-for-human`. Worked example: #15 (U1 visual concepts).

Work **lean**: the "Work lean" list in [implement-issue](../implement-issue/SKILL.md) governs
every step here. Load canvas material once:

- **Type instructions:** the reply to `create_from_type` carries them, so never call
  `describe_type` before it. For a canvas that already exists, read them once before the first
  canvas write. Of the type's `artifact-type/` files, read only the references they send you to.
- **Approved frames:** fetch them in one `read_file` call with `paths`, which saves them to disk
  outside the repository, then search the saved files with `rg`. Never print a whole frame or
  fetch it again.

Write `<n>` for the design ticket's number; examples show `15`.

## Steps

1. **Load the issue.** Handed off from implement-issue: reuse its `issue.json` and `base`.
   Otherwise follow implement-issue step 1.
   _Done when_ the issue is In Progress and `base` is saved. A refusal stops the run: report it
   and ask.

2. **Map states.** Name the target screens. Read the spec's
   [presentation contracts](../../../docs/spec/presentation.md#presentation-contracts) and the rule
   sections the ticket cites, then list the titles of earlier design tickets
   (`scripts/gh.sh issue list --state closed --search 'Design: in:title'`, plus #15). Fetch and
   read their `## Approved design` tables only for tickets that share target screens, navigation,
   or tokens with this ticket, plus #15. List
   every screen and state the criteria name, with its copy from the spec, and the approved
   frames to reuse by ID.
   _Done when_ each criterion maps to at least one listed state and every reused frame is
   named by ID.

3. **Draw three directions** on the canvas page `round1`
   ([canvas](../../../docs/agents/design.md#canvas)): create the canvas from the Design type
   titled `Bloom #<n> <topic>`, or add the page to the ticket's canvas. Each direction is a row
   of `<L>-<Screen>-<state>` frames from the approved material; shared states are
   `S-<Screen>-<state>`. Give each row its title note, its pitch-and-trade-offs sticky, and
   add one recommendation sticky. Draw only what is new; place reused frames' IDs on the
   sticky instead of redrawing them. A ticket that names fewer directions gets that many.
   _Done when_ every listed state has a frame in each direction (or an `S-` frame), and the
   recommendation names one direction with its reasons.

4. **Render and check every frame**, on every round and on the approved page. With the page's
   `.dc.html` files in one folder outside the repository, run `pnpm design:check <dir>` and open
   every screenshot it prints. This replaces the Design type's reading-only check: a frame
   nobody has seen rendered never goes to the product owner. On the screenshots look for what
   the command cannot judge: overlaps, icons, the companion's pose and each `note:` line, except
   the `no token for` notes, which step 6 decides on the approved page. Then check against the
   rules: 402x874 portrait, safe-area bands for the installed app and for Safari where they
   differ, a non-color cue per state, spec copy, and WCAG 2.2 sRGB relative-luminance contrast
   for every new text and indicator color pair, computed together in one quick
   `pnpm design:contrast` command rather than across multiple turns. Fix in one pass, then run
   the command again and open the screenshots of the changed frames.
   _Done when_ `pnpm design:check` exits 0 on the frames as they are on the canvas, you have
   opened every screenshot, and you have a contrast table for the new pairs.

5. **Get the pick.** Send the product owner the round's page link and ask which direction to
   take, recommended first (`AskUserQuestion` in Claude Code). Requested changes go on a new
   page `round<k+1>`; repeat steps 3-5 there.
   _Done when_ the product owner has named one direction.

6. **Complete the approved page.** Add the page `approved`, named `Direction <L> · all
states`, and copy the winner's frames to it under their `<L>-` stems, adding every listed
   state still missing and the Safari variants. Run step 4 on the page and keep running
   `pnpm design:check` on each approved-page revision. Open screenshots only for newly added
   states, Safari variants, or frames that changed since the winning round's step 4; do not reopen
   identical screenshots already inspected in that step 4. Then decide every value
   its `no token for` notes report
   ([token decisions](../../../docs/agents/design.md#approval)): move it to an existing token on
   the canvas, name a new token for it, or record it as an accepted difference with the reason.
   Run step 4 again after a move. Send the page link and the token decisions, and ask for
   approval of the whole page, of those decisions and of each open spec choice; repeat on
   requested changes. Ask only when every value the last run reported has a decision. On
   approval, before any other canvas write, call `list_files` once: its reply has the canvas
   version and the `sha256` of each `project/<stem>.dc.html`.
   _Done when_ the product owner has approved the page and its token decisions, every value
   `pnpm design:check` reports on the page has one, the frames on it match the step 2 list, and
   you have that one reply's version and its hash of every approved frame.

7. **Save the handoff.** Write `/tmp/bloom-issue-<n>/handoff.json` from its
   [contract](../../../docs/agents/design-handoff.md) and run the check there. Quote the product
   owner's approval and take the version and hashes from step 6's reply. The next session sees only
   this file, so write down every decision and requested change that lives only in this conversation.
   Then end with the exact command for a fresh session, alone in a `text` code block with the real
   issue number, for the
   [paste destination](../../../docs/agents/verification.md#paste-destination-for-skills).
   _Done when_ the check prints `handoff.json is complete`, and your last message links the canvas and
   the approved page, says what failed or was not verified, and ends with that command.
