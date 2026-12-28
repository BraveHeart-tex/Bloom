---
name: design-handoff
description: Turn an approved Bloom design into its approval entry, frame table, spec decisions and build tickets, from the handoff.json that design-ticket saved.
disable-model-invocation: true
---

Start in a fresh session, after [design-ticket](../design-ticket/SKILL.md) has ended at the product
owner's approval. Done means the approval entry, the `## Approved design` table, the data needs and
the build tickets are posted, and the design ticket is closed or closes when its decisions PR merges.

`/tmp/bloom-issue-<n>/handoff.json` ([the file](../../../docs/agents/design-handoff.md)) is the only
thing you take from the design session. Research anything else in the issue, the repository and the
links the file names. The rules (approval, data needs, citations, state setup) are in
[docs/agents/design.md](../../../docs/agents/design.md); read it from `## Frame IDs` on, once. The
"Work lean" list in [implement-issue](../implement-issue/SKILL.md) governs every step.

Write `<n>` for the design ticket's number. No number given: ask for it.

## Steps

1. **Check the handoff file.** Run its [check](../../../docs/agents/design-handoff.md) before anything
   else, `issue:start` included. When the file is absent or the check fails, stop: report every line
   it names, say that the design session or the product owner has to supply it, and write nothing to
   GitHub. Read the file, and stop the same way when `designTicket` is not `<n>` or
   `approval.statement` is not the product owner approving the page.
   Then load the issue and its checkout per implement-issue step 1; a missing `base` there is
   `baseCommit`.
   For a [lab](../../../docs/agents/design.md#lab) design, then run `pnpm design:handoff <n>`: it
   refuses a frame that is not registered or has no single build ticket. Assign each frame per step 6,
   creating a ticket that is still missing without its `## Frames` section, then correct the file's
   `buildTickets` and commit it. When the command prints the paths of its files, read them and use them
   in steps 2, 4 and 6 in place of the templates. A canvas design uses the templates.
   _Done when_ the check prints `handoff.json is complete`, the statement approves this ticket's
   page, and the issue is In Progress.

2. **Post the approval entry** from the command's `approval-entry.md`, or for a canvas design from
   [approval-entry.md](../design-ticket/templates/approval-entry.md) with
   `pnpm evidence:post <n> --from <file>`; add `--gate U1 --item <i>` when `u1Item` names one. Save
   the printed URL to `/tmp/bloom-issue-<n>/approval-url`. The command cannot know the design ticket's
   acceptance criteria: add the ones the approval proves to the `Covers` line before posting.
   _Done when_ the read-back entry names the acceptance criteria it covers, the source version, every approved frame with its non-color
   cue, the contrast results, every decision, every token decision and what was not verified.

3. **Write the decisions** that name a `rule`: rewrite each rule in place in the spec or discovery
   docs ([approval](../../../docs/agents/design.md#approval)) and commit as `docs(#<n>): …`. The PR
   waits for step 7, because its merge closes the ticket. Skip when no decision names a rule.
   _Done when_ every such decision is committed at its rule with its exact approved copy, or there is
   none.

4. **Add the frame table** to the design ticket's description as `## Approved design`, from
   the command's `approved-design.md`, or for a canvas design from
   [approved-design.md](../design-ticket/templates/approved-design.md), per
   [changing scope](../../../docs/agents/tickets.md#changing-scope). A criterion the frames do not
   meet moves to a follow-up ticket first. For a canvas design, copy the hashes from the file, never
   newly listed ones: the canvas may have been saved since approval.
   _Done when_ the read-back description lists every approved frame by ID with what it shows and,
   for a canvas design, its SHA-256 from the file.

5. **List data needs.** Match every need in the file, and every frame rule it leaves out, to what
   supplies it ([data needs](../../../docs/agents/design.md#data-needs)): a domain function, local
   command or query, spec rule, or an owning ticket's criterion. A need nothing supplies becomes a
   criterion on its owner, a new ticket, or a question for the product owner.
   _Done when_ the table (need, frames, met by) is posted on the design ticket and every row names
   what meets it or the product owner's drop.

6. **Write the build tickets.** Start from `buildTickets` and the issues this ticket blocks. Give each
   ticket that builds approved frames a `## Frames` section: the command's
   `frames-<ticket>.md`, with each Proof set to the test that proves the frame where there is one. For a
   canvas design, start from [frames.md](../design-ticket/templates/frames.md) and fill its
   [state setup columns](../../../docs/agents/design.md#state-setup) from each frame's `setup`. Cite
   frame IDs in its criteria ([citations](../../../docs/agents/design.md#citations)). Carry over
   the token decisions: a criterion adds each new token to `app.css` with its value, and each accepted
   difference goes under Known differences of its frames. Give each open question to its owner. A
   ticket citing a superseded frame moves to the new ID. Split by screen when a ticket would pass
   eight criteria ([shape](../../../docs/agents/tickets.md#shape)). Rewrite an existing ticket per
   changing scope; create a new one with `pnpm issue:create`, blocked by what it needs.
   _Done when_ every approved frame has exactly one owning ticket, every body passes
   `pnpm ticket:lint`, and every rewritten ticket has its scope comment.

7. **Finish** ([closing](../../../docs/agents/tickets.md#closing)).
   - **No commit in step 3:**
     `pnpm issue:finish <n> --existing-evidence "$(cat /tmp/bloom-issue-<n>/approval-url)"`.
   - **Decisions committed:** open the PR and wait for its checks per implement-issue steps 7-9. It
     declares the ticket and links the approval entry in its `## Evidence`. Hand it off; when the
     maintainer reports the merge, confirm it per
     [after the merge](../../../docs/agents/after-merge.md).

   _Done when_ the issue is closed with ticked criteria and its evidence named, or the decisions PR is
   green and handed off, with every decision reaching its rule on `main` when it merges.

Report: the source and approved-page links, the approval entry, the build tickets and their frames,
the decisions PR if any, what failed, what's next.
