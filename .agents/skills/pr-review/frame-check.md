# Checking frames in a review

Run when the linked issue has a `## Frames` table. In a second review, apply its
[frame rule](second-review.md) first: it can skip this check.

1. Run `pnpm --dir <worktree> lab:compare <design ticket>` in the step 2 worktree
   ([lab comparison](../../../docs/agents/design.md#comparing-with-the-build)). A match needs no image. Open every mismatch it prints,
   once; each is a finding. A comparison you could not run goes under `Not checked:`.
2. Check that the PR removes a frame from `handoff.json` only when it deletes that frame as
   [after the build](../../../docs/agents/design.md#after-the-build) says.
3. Record the reviewed `HEAD` SHA and the command's verdict.

Frames without an `apps/web/lab/<design ticket>/` folder were approved on a canvas: follow
[canvas frames](../../../docs/agents/design-canvas.md#building-and-reviewing-canvas-frames) instead.
