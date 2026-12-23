**Area:** {{area}} · **Executor:** coding agent with product-owner approval
**Traceability:** {{stories and spec rules}}; feeds #{{build ticket}}
Blocking relationships are set as native issue dependencies.

## What to build

Design frames for {{the flow, from the user's side}} on a Design canvas, approved by the product owner before #{{build ticket}} starts. Reuse the approved frames {{IDs, such as 15·A-Today-3-window}}; design only what is new. Follows the [design-ticket skill](https://github.com/BraveHeart-tex/Bloom/blob/main/.agents/skills/design-ticket/SKILL.md) and [docs/agents/design.md](https://github.com/BraveHeart-tex/Bloom/blob/main/docs/agents/design.md).

States the frames must show:

- {{One state per line, with its spec copy in quotes.}}

## Read

- `docs/spec/presentation.md` - {{the presentation contract sections}}
- `docs/spec/{{file}}.md` - {{the rule sections}}
- `docs/discovery/period-tracker.md` - U1 visual direction and remaining spec choices

## Preserve

- Frames draw the spec's behavior and copy; they never change it.
- Canvas content uses synthetic data only.

## Acceptance criteria

- [ ] {{One screen and its states}} as frames on the approved page - Evidence: approval entry
- [ ] The product owner approved the page and each open spec choice - Evidence: approval entry
- [ ] Every approved frame is owned by exactly one build ticket that cites it - Evidence: read-back of the build tickets

## Out of scope

- Building the frames (#{{build ticket}}); {{each nearby item, with the issue that owns it}}

## Escalate when

- A frame would need a behavior or copy change rather than presentation.
