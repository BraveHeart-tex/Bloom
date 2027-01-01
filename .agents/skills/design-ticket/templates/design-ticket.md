**Area:** {{area}} · **Executor:** coding agent with product-owner approval
**Traceability:** {{stories and spec rules}}; feeds #{{build ticket}}
Blocking relationships are set as native issue dependencies.

## What to build

Design frames for {{the flow, from the user's side}} in the design lab, approved by the product owner before #{{build ticket}} starts. Start from the approved frames {{IDs, such as 15·A-Today-3-window}}; only a direction labelled as a redesign may rearrange them. Follows the [design-ticket skill](https://github.com/BraveHeart-tex/Bloom/blob/main/.agents/skills/design-ticket/SKILL.md) and [docs/agents/design.md](https://github.com/BraveHeart-tex/Bloom/blob/main/docs/agents/design.md).

The first round draws only the main screen, {{screen and state}}, in each direction. The approved direction must show these states:

- {{One state per line, with what the spec says its copy must say and must never say.}}

## Read

- `docs/spec/presentation.md` - {{the presentation contract sections}}
- `docs/spec/{{file}}.md` - {{the rule sections}}
- `docs/discovery/period-tracker.md` - U1 visual direction and remaining spec choices

## Preserve

- The spec owns the behavior and what copy must say and must never say; frames never change either. This ticket owns the exact words, and the approved words go back into the spec at handoff.
- Frames use synthetic data only.

## Acceptance criteria

- [ ] {{One screen and its states}} as approved lab frames - Evidence: approval entry
- [ ] The product owner approved the frames and each open spec choice - Evidence: approval entry
- [ ] Every approved frame is owned by exactly one build ticket that cites it - Evidence: read-back of the build tickets

## Out of scope

- Building the frames (#{{build ticket}}); {{each nearby item, with the issue that owns it}}

## Escalate when

- A frame would need different behavior, or copy that says something the spec does not allow.
