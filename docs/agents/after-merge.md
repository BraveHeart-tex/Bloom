# After the merge

Read this when verify on `main` or closeout failed, when a gate-counted check needs its evidence
posted, or when later work waits for the merge. The run that opened the PR ends at its handoff.

## Verify on main

The queue's squash commit runs `deploy` and `commit-metadata` on
`main`. The commit's one full verify is the `verify / Full verify` job inside `deploy`
([pipeline](../deployment.md#pipeline)). It first requires the three browser shards to pass,
then runs the remaining checks and uploads the deploy artifact. A shard failure fails
`Full verify`; inspect the failed shard's log for the test failure. Get the squash commit with
`sha=$(gh pr view <pr> --json mergeCommit --jq .mergeCommit.oid)`, which is empty until the PR
merges, then find the run with
`gh run list --workflow deploy.yml --commit "$sha" --json databaseId` and read the job with
`gh run view <run> --json jobs`: a failed deploy after it is not a failed verify. No
merge cancels another's verify, but an older commit's deploy is refused as superseded once a
newer runtime commit is on `main`. A red verify on `main` is fixed forward first,
with a new PR.

## Closeout

Once the queue merges the PR, the `closeout` workflow ticks
the declared issue's criteria, posts its evidence comment and closes it
([closing](tickets.md#closing)). Check its run with
`scripts/gh.sh run list --workflow closeout.yml --limit 5 --json url,conclusion,displayTitle`.
A failed run: fix the cause, then replay it with
`scripts/gh.sh workflow run closeout.yml -f pr=<pr>` or from the Actions tab (`closeout`, Run
workflow, the PR number). A replay finishes without a duplicate comment.

The work is complete when the merged commit's `verify / Full verify` job and `commit-metadata` run
on `main` are green, and the issue is closed with ticked criteria and closeout's evidence comment
names the merged commit and the PR's exact-head `verify` run.

## Gate evidence

For each gate-counted check, also post `pnpm evidence:post <n> --gate <G> --item <i> ...`
([content rule](evidence.md#content-rule)).
