---
name: plan-issue-run
description: Plan an unattended implement-issue run for a batch of Bloom GitHub issues and return ready-to-paste session prompts.
disable-model-invocation: true
---

Plan a run for the issues the user passed with the invocation (`#n` or URLs). No issues given:
list open `ready-for-agent` issues in Project To Do
(`gh issue list --label ready-for-agent --state open --json number,title`) and ask which to
plan. Implement nothing: read, decide, and return the prompts the user pastes into
implementation sessions.

## Steps

1. **Load each issue.** `gh issue view <n> --json number,title,body,labels,state`, plus its
   blockers, narrowed with `--jq`:

   ```sh
   gh api graphql -f query='{repository(owner:"BraveHeart-tex",name:"Bloom"){issue(number:<n>){blockedBy(first:20){nodes{number state}}}}}' --jq '.data.repository.issue.blockedBy.nodes'
   ```

   _Done when_ every issue's state, labels and blockers are known.

2. **Sort.**
   - Closed: drop.
   - Not labelled `ready-for-agent`: drop and name its label; it needs `triage-issue` first.
   - A parent (has sub-issues): drop it and plan its open sub-issues instead.
   - Blocked by an open issue outside the list: drop and name the blocker.
   - Blocked by an issue inside the list: order it after its blocker.

   _Done when_ every issue is dropped with a reason or kept.

3. **Find overlap.** Name the files and areas each kept issue touches, from its `## Read`
   section, the spec sections and ADRs it cites, and `rg` for the modules and terms it names.
   Issues sharing files, tests or docs run in one session, one after another. Every session
   lands through its own PR and the merge queue
   ([ADR 0010](../../../docs/adr/0010-pr-only-integration-through-a-merge-queue.md)), so
   parallel sessions are only for issues with no overlap.
   _Done when_ every kept issue belongs to exactly one session.

4. **Order each session.** Blockers first; then fixes for a red `main` or broken tests that
   would fail other issues' checks; then the rest, smallest first.

5. **Write one prompt per session** in this shape. Replace each invocation placeholder with
   the `implement-issue` instruction for that issue using the rule for the
   [paste destination](../../../docs/agents/verification.md#paste-destination-for-skills).

   ```
   <implement-issue instruction for the first issue>

   Then run, in this same session and in this order, each after closeout closes the previous one (docs/agents/after-merge.md):
   1. <implement-issue instruction for the next issue>

   Rules for the whole run:
   - Work unattended. Ask me only if an ambiguity changes scope, issue:start refuses, or CI stays red after two fix attempts (docs/agents/verification.md#when-ci-is-red). For anything else, pick the reading that matches the cited spec and note that choice in the evidence comment.
   - <issue-specific guidance>
   - If context needs to be shortened or the run resumes later, carry forward the current issue, its PR URL if one exists, the last completed checkpoint, the next step, and <the shared area these issues touch>. Resume from that checkpoint.
   - At the end, give one report covering all issues: each commit and verify run link, what changed, what failed, what's next.
   ```

   Add issue-specific guidance only where it prevents a likely mistake: a scope limit, a
   Preserve item that is easy to break, a spec rule to rewrite, the gate an evidence entry
   counts toward. A single-issue session drops the "Then run" block. Each issue
   gets its own worktree from implement-issue step 1.

## Reply

- One line per dropped issue, with the reason.
- One line per session: its issues in order, and why they are grouped and ordered so.
- Each session's prompt in its own code block, ready to paste.
