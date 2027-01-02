---
name: design-ticket
description: Run a Bloom design ticket from directions in the design lab to product-owner approval. Use for a design ticket, design directions, a design review round or design approval.
user-invocable: true
---

This skill ends when the product owner's approval of the lab frames is saved to
`apps/web/lab/<n>/handoff.json`; [design-handoff](../design-handoff/SKILL.md) does the rest in a fresh
session. You act as the designer. Read before step 2:

- [docs/agents/design.md](../../../docs/agents/design.md): the lab, frame IDs and approval;
- [checklist.md](checklist.md): what a good screen and good copy are;
- the [taste list](../../../DESIGN.md#taste): what the product owner liked and refused. Propose changes to
  it when you ask for approval.

Invoked without a design ticket: ask what to design. Work without a ticket gets one
from [the template](templates/design-ticket.md) and `pnpm issue:create --state ready-for-human`. Only when
the product owner asks for a canvas by name, draw with the
[canvas replacements](../../../docs/agents/design-canvas.md#drawing-on-a-canvas).

Work **lean**, by the rules this prints; leave the rest of that file unopened:
`awk '/^## |^[0-9]+\. /{p=/^## Work lean/} p' .agents/skills/implement-issue/SKILL.md`

## Steps

1. **Load the issue.** Handed off from implement-issue: reuse its `issue.json` and `base`. Otherwise
   follow what this prints: `awk '/^## |^[0-9]+\. /{p=/^1\. /} p' .agents/skills/implement-issue/SKILL.md`
   Every ticket runs **Full**, however small the change: three directions, or as many as the ticket names,
   with references and both audits. Only the product owner's own words reduce it:
   - **Light**, when they ask for it: no references or first audit, and only as many directions as the
     choice needs. With one, skip step 5.
   - **No audit**, when they say so: skip the audits they name, or both, and keep the rest.

   _Done when_ `base` is saved and you have stated the size, quoting the request that reduced it. A
   refusal stops the run: report it and ask.

2. **Map states.** Read the spec's
   [presentation contracts](../../../docs/spec/presentation.md#presentation-contracts), the rules the ticket
   cites and the ticket's comments. Find earlier designs with
   `scripts/gh.sh issue list --state closed --search 'Design: in:title'`; read `## Approved design` only in
   #15 and tickets that share screens, navigation or tokens with this one.
   _Done when_ each criterion maps to a listed state, with what its copy must say, and every reused frame
   is named by ID.

3. **Write the brief**, before any frame, in `/tmp/bloom-issue-<n>/brief.md`. About five lines: what the
   person came to find out, what comes first, second and third, and what is left out. For Full, then look at
   2-3 real apps: the product owner's screenshots first, then OpenUI with at most three search calls and
   three opened images, or web search when it is not connected or finds nothing. Search for the layout
   problem, never naming Bloom or health data. Note what to borrow and avoid, with app name and link;
   third-party screens stay out of the repository. Then write about six ideas, one line each. Those that
   differ most in **structure**, not styling, become the directions. One may be a
   [redesign](../../../docs/agents/design.md#drawing-frames) when that gives a better hierarchy.
   _Done when_ the file has the brief, the references for Full, the ideas and the chosen directions.
   It needs no approval.

4. **Draw the first round**: only the main screen of each direction, with realistic, busy data, by the
   [lab rules](../../../docs/agents/design.md#lab). **Copy first**: write all text as one list, and fix it
   until it passes the copy tests and the spec's contracts. Then build the frames and **check** them:
   - `pnpm lab:check <n>` exits 0. In its images, judge icons, the companion's pose, alignment, non-color
     cues and each `note:` line. Fix in one pass and run it again.
   - `pnpm design:contrast` passes for all new color pairs, in one command.
   - A page longer than 874 px is captured whole with `--zoom <frame> main`.

   For Full, unless the product owner skipped this audit, run the [auditor](checklist.md#auditor) before
   the first review and settle its findings.
   _Done when_ the checks pass, any audit is settled and you recommend one direction with reasons.

5. **Get the pick.** Commit the round. Run `pnpm lab:phone` in the background and send its network address
   with `/?ticket=<n>`, the brief and the open findings. Ask for a direction, recommended first
   (`AskUserQuestion` in Claude Code). Make requested changes, check them and ask again.
   Stop the command after the review.

   A **rejection** asks for new directions instead of changes. After the first, return to step 3. After a
   session's second, here or in step 6, stop: push the branch, post the brief, the product owner's words and every
   rejected idea with its reason as a ticket comment, and end with this skill's command, as in step 7.
   _Done when_ the product owner has named one direction, or the comment is posted.

6. **Complete the direction.** Draw every other listed state, copy first, and delete the rejected
   directions with their registry entries. Check as in step 4, and the Safari preset where it differs.
   Give every value without a token a [decision](../../../docs/agents/design.md#approval). Unless the
   product owner skipped this audit, run a new auditor on all the frames and settle its findings. Check
   again after changes. Commit, push and send the address as in step 5. Ask for approval of the frames,
   the token decisions and each open spec choice; repeat on requested changes.
   _Done when_ the product owner has approved them, the frames match the step 2 list, and the pushed commit
   they approved is the approval commit.

7. **Save the handoff.** Write `apps/web/lab/<n>/handoff.json` from its
   [contract](../../../docs/agents/design-handoff.md) and run the check there. Quote the approval and name
   its commit's full SHA. The next session sees only this file: include every decision and requested
   change, and give new or changed copy a decision with its exact words and spec rule.
   Commit it after the approval commit and push. End with the exact command for a fresh session, alone in
   a `text` code block, for the
   [paste destination](../../../docs/agents/verification.md#paste-destination-for-skills).
   _Done when_ the check prints `handoff.json is complete`, the file is pushed, and your last message links
   the approval commit, says what failed or was not verified and ends with that command.
