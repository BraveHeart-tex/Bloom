# Agent engineering practices: primary-source research

Research date: 2026-12-20. Scope: production-quality engineering and efficient agent work for this PWA. No framework, dependency versions, tooling installation, scaffold, or enforcement configuration is selected here. Recommendations below adapt six primary sources; author experience is distinguished from tool behavior and independent evidence.

## Conclusion

**Recommendation:** establish a small, reviewable delivery contract before choosing additional tooling. Keep durable instructions concise, make objective requirements executable, and spend verification effort on meaningful user behavior. Token efficiency should mean fewer repeated discoveries and corrections, not fewer checks of sensitive behavior. None of these sources proves that an agent, tool, coverage percentage, or workflow guarantees quality.

## Verified sources and what they support

**Lauren Tan, “All Code Is Slop (Except Mine),” November 11, 2026.** The conference's official talk page identifies Tan and includes her source recording and transcript. She advocates architecture, types, lint rules, tests, and verification as stronger constraints than repeated prose corrections. Existing code is also agent input, so bad examples can be reproduced. Her team's particular restrictions are local engineering choices, not universal bans to copy. The transcript is explicitly machine-generated; this note paraphrases rather than quoting it. Reported production throughput/revert figures are speaker experience, not a controlled quality study. [Official talk and source recording](https://ai.engineer/code/2026/talks/lauren-tan)

**Identity check:** Tan's own speaking page identifies Lauren Tan and links her speaking history and sugarpirate contact. It contains older employer information, so it should not establish her current role. The relevant source above is the actual named conference talk; no TanStack affiliation is assumed. [Tan's authored speaking page](https://www.no.lol/speaking/)

**Kent C. Dodds, “Write tests. Not too many. Mostly integration,” July 13, 2019.** This is the verified author corresponding to “kent c dots.” Dodds argues for testing investment based on confidence and maintenance cost, favors integration coverage, and warns against tests tied to implementation details. He explicitly says his illustrative coverage percentage is invented, not scientific. This is experienced practitioner guidance, not evidence for a mandatory test ratio or numeric coverage target. Static checks and tests address different concerns. [Dodds's original post](https://kentcdodds.com/blog/write-tests)

**Dodds's actual repository guidance, retrieved today.** His website's AGENTS.md keeps the root entry small and points to focused agent documents for project context, code style, bugfix workflow, and testing. It asks for concise, project-specific updates as discoveries occur. This is an observable repository practice, not proof that a particular line limit produces better results. The linked default branch is mutable. [Owned repository AGENTS.md](https://github.com/kentcdodds/kentcdodds.com/blob/main/AGENTS.md)

**OpenAI Codex best practices, retrieved today.** Official guidance recommends task prompts with goal, context, constraints, and completion criteria; planning for difficult work; concise repository guidance; focused reusable skills; and explicit testing/review. It recommends one coherent unit of work per chat and warns against bloated project-long context. These are vendor recommendations, not comparative token-efficiency measurements. Model suggestions and UI commands are changeable and are not adopted here. [Official best practices](https://learn.chatgpt.com/guides/best-practices)

**GitHub protected-branch documentation, retrieved today.** Branch protection can require status checks and approving reviews before merge. Availability depends on repository visibility/plan, and bypass behavior requires deliberate configuration. This is an enforceable mechanism when configured, unlike an instruction telling an agent to run checks. It enforces selected requirements, not correctness of those requirements or completeness of tests. [Official branch-protection documentation](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

## Proposed delivery contract

The following is a recommendation for this repository, not a claim that either author prescribes this exact pipeline.

1. **Triage:** state the concrete problem, affected user behavior, evidence, and scope. Distinguish a bug from a new decision. Link the owning issue/spec rather than duplicating its full text across prompts.
2. **Specify:** define observable acceptance examples and unresolved decisions before implementation. For this domain, examples should preserve unknown versus absent, recorded versus estimated, and explicit incomplete-history semantics. Capture durable decisions once; link the relevant glossary or decision record.
3. **Design when needed:** identify data ownership, trust boundaries, state transitions, and failure/recovery behavior. A small change needs a small explanation. Storage migrations, backup restoration, and reminder cancellation justify deeper design review than a text edit. The separate local privacy lock has been excluded from this MVP.
4. **Implement:** one bounded behavior change with known inputs, affected areas, and a stopping condition. Reuse established interfaces and patterns. Avoid unrelated cleanup or a simultaneous framework/tooling migration.
5. **Verify and review:** report actual commands/results, demonstrate changed behavior, inspect the diff for regressions, and identify material limitations. Review should check the agreed behavior and data boundaries, not merely formatting or an agent's confidence.

## Make each rule live in the right place

| Concern | Recommended home | What checks it |
| --- | --- | --- |
| Intent, scope, acceptance | Issue/spec plus short task brief | Human decision and behavior review |
| Stable navigation and commands | Small root AGENTS.md; scoped linked docs | Agent instruction, kept accurate |
| Repeatable task procedure | Focused skill with inputs/outputs | Workflow plus its executable checks |
| Formatting and routine code conventions | Shared formatter/lint configuration | Deterministic local and CI checks |
| Type/interface consistency | Selected language/type tooling | Compiler/type checker |
| Module/data boundaries | Small explicit APIs and dependency rules | Static checks where practical; review elsewhere |
| Domain behavior and recovery | Meaningful tests and manual evidence | Automated tests plus targeted review |
| Merge readiness | Repository checks/review policy | Configured CI/branch controls |

**Recommendation:** provide one documented local verification entry point when implementation begins, reused in CI. Separate fast feedback from slower behavior checks without letting a fast pass imply complete verification. Do not add a rule for every imaginable mistake; first determine whether an observed recurring error merits a better API, automated check, or brief instruction.

## Control context and verification cost

**Recommendations:** begin with file discovery and a narrow search; read the owning code and nearby tests before expanding. Cache findings in concise durable notes only when reusable. State what new evidence would justify broader investigation. Stop searching once the scoped decision has sufficient evidence; avoid rereading unchanged files and reproducing full logs in prompts. Preserve a compact handoff of decisions, changed files, check results, and remaining uncertainty.

Test use cases rather than internal call choreography. For this PWA, prioritize data preservation, offline editing, restore correctness, access boundaries, estimate provenance, and reminder state changes. Use isolated tests where they clarify domain rules and integrated tests where components must cooperate. Do not mandate a testing trophy ratio, blanket snapshot suite, universal coverage percentage, or formal verification for all code. Add stronger checks where consequences justify them.

## Next engineering decision

Should each implementation slice require a linked acceptance contract, passing agreed checks, and human review before merge, with additional design review for data/security/recovery changes?

## Candidate enforcement mechanisms, conditional on the selected stack

These are capability findings and recommendations, not installed tooling or an approved framework choice.

- **Strict TypeScript:** the strict setting enables a family of type checks. Recommendation: keep strict checking an explicit documented invariant if TypeScript is selected, with typed contracts at the domain/storage/server boundary. A compiler does not establish correct health-domain behavior. [Official strict documentation](https://www.typescriptlang.org/tsconfig/strict.html)
- **Type-aware ESLint:** typescript-eslint can use TypeScript type information for deeper checks, with additional analysis cost. Recommendation: use appropriate type-aware presets and a focused set of high-value rules; choose the fast/final verification split deliberately. Do not install multiple overlapping linters solely to multiply checks. [Official typed-linting documentation](https://typescript-eslint.io/getting-started/typed-linting/)
- **One formatter:** use a shared formatter for layout conventions and avoid contradictory lint-format rules. Formatting is mechanically enforceable; maintainability still needs domain/API design and review. [Prettier: integration with linters](https://prettier.io/docs/integrating-with-linters)
- **Import boundaries and cycles:** dependency-cruiser can validate dependency rules in JavaScript/TypeScript projects. Recommendation: enforce only actual chosen boundaries, such as preventing server reminder code from importing full device health-history access. A separate dependency tool is optional if the chosen linter already covers the needed constraints. [Official dependency-cruiser repository](https://github.com/sverweij/dependency-cruiser)
- **Dead-code/dependency checks:** the reference repositories use Knip. Its official documentation describes unused file, dependency, and export detection. Recommendation: use after entry points and build/runtime conventions are known, with explicit integration rather than treating false-positive suppression as normal. [Knip overview](https://knip.dev/)
- **Behavior verification:** Testing Library's published principles favor testing through user-observable behavior. Recommendation: automate meaningful domain/data-integrity regressions at the cheapest adequate level, and use browser/device evidence for critical PWA journeys. Avoid tests that merely restate implementation or blanket test requirements for reversible cosmetic changes. [Official guiding principles](https://testing-library.com/docs/guiding-principles/)

Recommended protected examples for this product: blank versus explicit absence; recorded versus predicted provenance; no silent period boundaries; optional logs cannot change forecast dates; incomplete-gap exclusion; restore failure preserving current data; user isolation; offline deletion and pending remote cancellation. These are examples of behavior worth proving, not a final test plan.

## Comment-policy follow-up

The user recalled Tan's near-total comment restriction. The official talk transcript does explicitly describe banning 99% of comments, citing staleness and comments rationalizing problematic workarounds; it favors correcting the underlying design and adding executable constraints. This is her team's reported policy, not an independently validated universal percentage. [Official talk, approximately 1:09:28–1:10:43](https://ai.engineer/code/2026/talks/lauren-tan)

Local policy confirmed in Q65 of the discovery record: no comments by default; tightly limited exceptions for required legal/tool metadata and essential non-obvious constraints that cannot be expressed adequately through names, types, structure, or tests. Exclude narration, routine function docblocks, commented-out code, and explanations used to excuse an unresolved defect. Mechanically detect disallowed comment/directive forms where practical; review necessity and avoid percentage quotas. A suppression that weakens a quality gate still needs a scoped justification under Q64. This policy does not prohibit necessary user documentation or the canonical glossary/ADRs.
