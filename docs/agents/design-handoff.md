# Design handoff file

A design ticket runs in two sessions: [`design-ticket`](../../.agents/skills/design-ticket/SKILL.md)
ends at the product owner's approval, and
[`design-handoff`](../../.agents/skills/design-handoff/SKILL.md) turns the approval into its records
and build tickets. `handoff.json` is all that passes between them. It is
`apps/web/lab/<n>/handoff.json`, committed beside the [lab](design.md#lab) frames. Its
`approval.source` has kind `commit` and names the approval commit, which is earlier than the commit
that adds the file. A [canvas design](design-canvas.md#handing-off-a-canvas-design) keeps its file
elsewhere.

**Fields.** [`handoff.json`](../../.agents/skills/design-handoff/contract/handoff.json) is the
contract: its shape is the file's shape and each `{{…}}` describes the value that replaces it. Every
field is required. Write `"none"` or `"not applicable"` only where the description offers it, and
`"none"` in place of a whole list only where the contract's list starts with it.

**Check.** From the repository root, this prints `handoff.json is complete`, or fails and names each
field that is missing:

```sh
jq -r --slurpfile contract .agents/skills/design-handoff/contract/handoff.json \
  -f .agents/skills/design-handoff/contract/check.jq apps/web/lab/<n>/handoff.json
```

**Paperwork.** `pnpm design:handoff <n>` runs this check, compares the frames with
the lab's registry and the build tickets, and writes the approval entry, the `## Approved design`
section and each build ticket's `## Frames` section to a temporary folder. It never posts.

**Truth.** The check sees that a field is filled, not that it is true. A value comes from the design
session: what the product owner said, what a command printed, what a screenshot showed. A gap is
reported to the product owner and stays a gap until its source fills it: approval, its date and a
check's result are never worked out from the other fields.
