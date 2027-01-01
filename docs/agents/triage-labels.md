# Triage Labels

Map canonical roles to these GitHub labels:

| Role | Label in our tracker | Meaning |
| --- | --- | --- |
| needs-triage | needs-triage | Maintainer needs to evaluate the issue |
| needs-info | needs-info | Waiting on the reporter for information |
| ready-for-agent | ready-for-agent | Fully specified and ready for an agent |
| ready-for-human | ready-for-human | Requires human implementation |
| wontfix | wontfix | Will not be actioned |

When a skill mentions a role, use the corresponding label.
Edit the tracker column to change the vocabulary later.

## Model label

`sonnet` sits beside `ready-for-agent` and means Sonnet on medium effort builds the ticket. Without
it, Opus on medium effort does, so a forgotten label is harmless. The maintainer's `bloom <n>` shell
command reads it to start the session.

Add it when the spec is clear and none of these apply:

- auth, migrations or stored data
- prediction logic
- architecture or design
- an unclear cause or spec, such as an audit that decides what to change

Size alone is no reason to leave it off. A parent ticket never gets it, since nobody builds one.
