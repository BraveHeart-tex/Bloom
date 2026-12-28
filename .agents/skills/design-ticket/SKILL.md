---
name: design-ticket
description: Run a Bloom design ticket from directions in the design lab to product-owner approval. Use for a design ticket, design directions, a design review round or design approval.
user-invocable: true
---

This skill ends when the product owner approves the ticket's lab frames and the approval is saved to
`apps/web/lab/<n>/handoff.json`. The approval entry, frame table and build tickets are
[design-handoff](../design-handoff/SKILL.md)'s, in a fresh session without the design screenshots in
context. You act as the designer. The rules (lab, frame IDs, approval) are in
[docs/agents/design.md](../../../docs/agents/design.md); read it once. Invoked without a design
ticket: ask what to design. Work that needs approval and has no design ticket gets one first,
from [templates/design-ticket.md](templates/design-ticket.md) and `pnpm issue:create --state
ready-for-human`. Worked example: #398 (Calendar log markers).

Only when the product owner asks for a canvas by name, draw there instead, with the replacements in
[canvas frames](../../../docs/agents/design-canvas.md#drawing-on-a-canvas).

Work **lean**: the "Work lean" list in [implement-issue](../implement-issue/SKILL.md) governs every
step here. Open only the images `pnpm lab:check` prints, once each, and take no screenshots of your own.

Write `<n>` for the design ticket's number; examples show `398`.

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

3. **Draw three directions** in `apps/web/lab/<n>/` ([lab](../../../docs/agents/design.md#lab)): one
   `<L>-<Screen>-<state>.tsx` for each state, built from the production screen and registered under its
   direction with a name, a pitch and its trade-offs. States every direction shares go under `S`. Draw
   only what is new. A ticket that names fewer directions gets that many. Pick one direction to
   recommend.
   _Done when_ every listed state has a frame in each direction (or an `S-` frame), and the
   recommendation names one direction with its reasons.

4. **Check the frames** after each round of changes with `pnpm lab:check <n>`. Fix a failure from its
   text. Look in the images it prints for what the command cannot judge: icons, the companion's pose,
   alignment and each `note:` line, except values without a token, which step 6 decides. Check every
   frame against the spec copy and for a non-color cue, and compute the contrast of all new color pairs
   in one `pnpm design:contrast` command. Fix in one pass, then run the check again.
   _Done when_ `pnpm lab:check <n>` exits 0 on the frames as they are, you have opened every image it
   printed once, and you have a contrast table for the new pairs.

5. **Get the pick.** Commit the round. Run `pnpm lab:phone` in the background, send the product owner
   its network address with `/?ticket=<n>` to open on a phone, and ask which direction to take,
   recommended first (`AskUserQuestion` in Claude Code). Requested changes edit the frames in place;
   repeat steps 4-5. Stop the command after the review.
   _Done when_ the product owner has named one direction.

6. **Complete the approved direction.** Add every listed state still missing to the winner, delete the
   rejected directions with their registry entries, and run step 4. Look at the Safari preset where the
   installed app and Safari differ. Then decide every value the check reports without a token
   ([token decisions](../../../docs/agents/design.md#approval)): move it to an existing token, name a
   new token for it, or record it as an accepted difference with the reason. Run step 4 again after a
   move. Commit and push the frames, send the phone address as in step 5 with the token decisions, and
   ask for approval of all the frames, of those decisions and of each open spec choice; repeat on
   requested changes. Ask only when every value the last run reported has a decision.
   _Done when_ the product owner has approved the frames and their token decisions, the frames match the
   step 2 list, and the pushed commit they approved is the approval commit.

7. **Save the handoff.** Write `apps/web/lab/<n>/handoff.json` from its
   [contract](../../../docs/agents/design-handoff.md) and run the check there. Quote the product
   owner's approval and name the approval commit's full SHA. The next session sees only this file, so
   write down every decision and requested change that lives only in this conversation. Commit it after
   the approval commit and push the branch.
   Then end with the exact command for a fresh session, alone in a `text` code block with the real
   issue number, for the
   [paste destination](../../../docs/agents/verification.md#paste-destination-for-skills).
   _Done when_ the check prints `handoff.json is complete`, the file is pushed, and your last message
   links the approval commit, says what failed or was not verified, and ends with that command.
