# Design handoff file

A design ticket runs in two sessions: [`design-ticket`](../../.agents/skills/design-ticket/SKILL.md)
ends at the product owner's approval, and
[`design-handoff`](../../.agents/skills/design-handoff/SKILL.md) turns the approval into its records
and build tickets. `handoff.json` is all that passes between them. Its path depends on where the
design was drawn:

- **Canvas ticket:** `/tmp/bloom-issue-<n>/handoff.json`.
- **[Lab](design.md#lab) ticket:** `apps/web/lab/<n>/handoff.json`, committed beside the frames. Its
  `approval.source` has kind `commit` and names the approval commit, which is earlier than the commit
  that adds the file.

For a lab ticket, use the lab path wherever `design-ticket` or `design-handoff` names
`/tmp/bloom-issue-<n>/handoff.json`. Their other `/tmp/bloom-issue-<n>/` files stay there.

**Fields.** [`handoff.json`](../../.agents/skills/design-handoff/contract/handoff.json) is the
contract: its shape is the file's shape and each `{{…}}` describes the value that replaces it. Every
field is required. Write `"none"` or `"not applicable"` only where the description offers it, and
`"none"` in place of a whole list only where the contract's list starts with it.

**Check.** From the repository root, this prints `handoff.json is complete`, or fails and names each
field that is missing. For a lab ticket, replace the last argument with its path:

```sh
jq -r --slurpfile contract .agents/skills/design-handoff/contract/handoff.json \
  -f .agents/skills/design-handoff/contract/check.jq /tmp/bloom-issue-<n>/handoff.json
```

**Paperwork.** For a lab ticket, `pnpm design:handoff <n>` runs this check, compares the frames with
the lab's registry and the build tickets, and writes the approval entry, the `## Approved design`
section and each build ticket's `## Frames` section to a temporary folder. It never posts.

**Truth.** The check sees that a field is filled, not that it is true. A value comes from the design
session: what the product owner said, what a command printed, what a screenshot showed. A gap is
reported to the product owner and stays a gap until its source fills it: approval, its date and a
check's result are never worked out from the other fields.
