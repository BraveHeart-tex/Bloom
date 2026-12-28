# Checking frames in a review

Run when the linked issue's `## Frames` table has the state setup columns (Account, Session, …). In a
second review, apply its [frame rule](second-review.md) first: it can skip this check.

For frames from a [lab](../../../docs/agents/design.md#lab) design, run
`pnpm --dir <worktree> lab:compare <design ticket>` in the step 2 worktree instead of these steps. A
match needs no image. Open every mismatch it prints; each is a finding. Also check that the PR removes
a frame from `handoff.json` only when it deletes that frame as the Lab section says.

1. Save the frames' `.dc.html` files from the canvas to a folder outside the repository.
2. In a detached worktree at the PR's head commit, added and removed as for a
   [mutation](SKILL.md#judging-that-a-test-goes-red), run
   `pnpm --dir <worktree> frames:check <n> <folder>` with the issue's number and an absolute folder.
   When the review also needs a `mutation`, use one disposable detached worktree for both before
   tearing it down; do not create, install and remove it twice.
3. Open every sheet it prints ([frame check](../../../docs/agents/design.md#frame-check)). A
   difference that is not under Known differences is a finding. A sheet you could not make or open
   goes under `Not checked:`.
4. Record the reviewed `HEAD` SHA and frame input paths.
