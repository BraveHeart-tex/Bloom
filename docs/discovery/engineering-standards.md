# Engineering standards: discovery handoff

Status: final review feedback incorporated; confirmed requirements and explicitly provisional engineering recommendations are distinguished. No application tooling, skills, CI, branch settings, or framework has been installed/configured during discovery. This is not a final implementation specification.

## Confirmed policies

- Production-quality structure and data handling are required even for the small initial audience. [Q19](period-tracker.md)
- Agreed quality gates must pass before integration. Agents must not weaken a check merely to make their change pass; guardrail changes must be explicitly scoped, justified, and reviewed. [Q64](period-tracker.md)
- No code comments by default. Names, types, structure, and meaningful tests carry meaning. Exceptions: required legal/tool metadata and rare essential non-obvious constraints code cannot adequately express. Disallow narration, routine function docblocks, commented-out code, and excuses for unresolved design problems. No percentage quota; necessary documentation/glossary/ADRs remain separate. Mechanical rules plus review assess compliance. [Q65](period-tracker.md)
- Agents may integrate routine approved work autonomously after applicable checks/review. Review unresolved product decisions and high-impact designs before implementation. Approved direction must not trigger repeated permission requests. Integration mechanism must enforce gates; reference-repo bypass/direct-to-main scripts are not implicitly adopted. [Q66](period-tracker.md)
- No advertising trackers, third-party product analytics, or session replay. Exact operational diagnostics require a minimal, privacy-conscious design; this is not permission to upload health logs. [Q61](period-tracker.md)

## Mandatory privacy boundaries and threat model

These are confirmed final-review requirements, extending the approved local-data boundary without adding an app lock, remote backup, or support-access feature. [Provenance](period-tracker.md#final-review-feedback)

- **Operator access:** approved application releases must provide no admin/support interface, endpoint, remote command, diagnostic upload or privileged account that remotely retrieves, browses or exports local health history. Operator status or email allowlisting does not authorize local-record access. The product owner’s subsequent 2026-12-20 approval trusts reviewed releases and bundled code: this requirement prohibits inspection features, but cannot guarantee protection from a malicious publisher or compromised release. Demonstrate the intended data flows and protected release pipeline, not immunity to trusted-code compromise. See the [explicit reconciliation in ADR 0004](../adr/0004-access-and-browser-trust.md#explicit-reconciliation-with-discovery).
- **Diagnostics:** recorded or derived health information must not enter application logs, error reports, analytics, crash reports, or third-party tracking systems. This includes captured state, screenshots, request bodies, exception context, prediction contents, and decrypted backup contents. Any operational diagnostics must use an explicit allowlist of non-health fields; credentials and backup secrets must also be excluded. Do not add a health-data debugging path as an exception.
- **Scripts and dependencies:** the product owner’s subsequent 2026-12-20 approval treats reviewed bundled dependencies and approved releases as trusted application code; browser-enforced isolation of every dependency is not required. This explicitly clarifies the earlier blanket third-party-script prohibition. No remotely loaded third-party executable scripts, advertising, analytics, session replay or third-party diagnostic SDKs. Minimize dependencies, especially code handling sensitive data; require lockfiles/frozen installs, vulnerability scanning and dependency-change review, restrictive CSP, explicit outbound allowlists, and protected build/deployment. FCM remains limited to approved messaging/installation behavior. Import rules are not isolation. Compromised bundles/releases can access or transmit local data; local-first storage, CSP and scanning do not guarantee protection from same-origin malicious code. [ADR 0004](../adr/0004-access-and-browser-trust.md) owns the full mandatory controls and residual risks.
- **Backups:** encryption and decryption happen entirely on-device. Do not send plaintext health backups, backup passwords, or decryption keys to the server, operator, or third-party processing services. Preserve the approved original-email check and backup-password restoration rules without server-side decryption.
- **Physical device access:** without the deferred separate app lock, someone with access to an unlocked device and its accessible signed-in app may access its contents. Sign-out behavior and same-user checks remain required, but email gating must not be represented as encryption or a guarantee against physical device access.

### Notification metadata access and retention

Restrict server notification metadata to the purpose, fields, identities, and services needed for approved access, scheduling, delivery, cancellation, and resumption. Apply least-privilege access and document who or what may access each field; metadata access must not become a health-history inspection facility. User-enabled detailed notifications do not permit health-bearing content to enter logs/error reports or expand the server into a history store. Reminder timing can still reveal sensitive patterns, as already accepted in Q22.

The retention policy must cover application storage, provider-side handling, and any operational records. It must distinguish access identity from reminder records and specify:

- Retain current routing/preferences only while needed for approved reminder operation or the existing pause/resume behavior. Do not keep an indefinite archive of delivered, expired, or replaced schedules.
- Expire or remove obsolete schedule data once it is no longer needed for delivery/cancellation processing, according to documented bounded retention.
- For offline deletion or cancellation, retain only the minimum outstanding cleanup state, then remove it when completed or handled under a documented bounded failure policy. Do not retain erased health history to perform cleanup.
- Honor Delete tracking data, sign-out pause, device handover, and user settings according to the approved lifecycle; preserve allowlisted access where required.

**Unresolved architecture gates:** exact roles/service permissions, per-field retention durations, provider constraints, failure bounds, and verifiable expiry/deletion mechanisms. These must be explicitly chosen and reviewed before releasing server persistence; "retain as needed" alone is not an adequate implemented policy. No numeric retention period is invented by discovery.

## Mandatory prediction safety and validation

These are confirmed requirements for period, ovulation, fertile-window, and phase estimates, as narrowed by the [prediction approach decision of 2026-12-21](period-tracker.md#prediction-approach-cited-calendar-estimates). They preserve required MVP scope under Q68 and the period-history-only inputs/pause rules. Estimates are suggestions for awareness from cited calendar methods, not validated forecasts. [Provenance](period-tracker.md#final-review-feedback)

- Document each output's policy before enabling it: the cited method, required inputs, which recorded intervals it uses, how it treats incomplete gaps, unknown ends and corrections, its basis and its unavailable cases. Unknown period ends remain unknown.
- Cite a published source for every method and numerical rule, including the 28-day starting assumption, ovulation offset, fertile-window length and cycle-length limit. Record each method's known limitations in its policy.
- Every output uses one cycle length: the length the user set, then the average of their recorded cycles, then 28 days. No other default is invented. Each output gives one answer, never a range of possible dates, by the [prediction rules](../agents/predictions.md) **(product-owner decision, #707, 2027-01-01)**.
- Irregular recorded cycles never withhold the expected period. Ovulation, fertile-window and phase estimates are withheld with a concise explanation only when the cycle length in use is outside the policy's cited range. Variable-cycle users retain logging/history.
- Define behavior for explicitly incomplete gaps, missing history, retrospective corrections, late periods, contraception changes, and manual pause/resumption.
- Word every estimate as the prediction rules say and link a short explanation of how it is calculated, including when the 28-day assumption is in use. Bloom claims no measured accuracy.
- Keep predicted ovulation distinct from confirmed ovulation. Calendar inference and optional observations must never be promoted to confirmation. All current MVP ovulation outputs are estimates; no ovulation-confirmation feature is introduced.
- Fertile-window estimates must not imply safe days, contraceptive effectiveness, or pregnancy likelihood. Do not add probability labels or infer pregnancy risk from reported encounters/protection methods.
- Require regression evidence for unsupported/inappropriate predictions, input-boundary violations, misrepresented basis/provenance, and related stale reminder behavior. Test both supported outputs and conditions in which no output should be shown. Optional logs cannot change forecast dates under Q55.

**Engineering gate P1:** per output, a documented policy with cited sources and a passing regression suite, approved by the product owner. No dataset evaluation is required. [Research](period-history-prediction-validation-research.md)

## Mandatory accessibility quality gates

Accessibility is an implementation responsibility and part of the required verification gate for affected work, not optional styling or a separate manual testing program. Scope follows the [accessibility decision of 2026-12-20](period-tracker.md#accessibility-scope-and-primary-visual-viewport), which supersedes earlier manual-evidence wording. [Provenance](period-tracker.md#final-review-feedback)

- Use semantic HTML and appropriate ARIA. Controls, labels, names, roles, selection/expanded states, validation messages, and important feedback have meaningful accessible names and states.
- Provide logical keyboard navigation where applicable, visible focus, and correct dialog/focus-return behavior without traps.
- Meet documented contrast criteria for text and interactive/state indicators. Distinguish interactive elements clearly.
- Provide appropriate form labels, validation and error feedback, programmatically associated and announced.
- Use appropriate mobile touch targets and spacing, with measurable acceptance criteria.
- Respect reduced-motion preferences and preserve meaning/usability when animations are reduced or removed.
- Never rely on color alone to distinguish observations, predictions, uncertainty, selection, errors, or other meaningful states.

Verify with automated accessibility checks where practical, run through the standard verification entry point at the [primary visual viewport](../spec/presentation.md#presentation-contracts) (iPhone 17 portrait, 402×874 CSS pixels, not physical pixels). A clean lint run or screenshot alone does not establish accessibility. Not required: manual VoiceOver testing, 200% text-scaling validation, dedicated accessibility certification and separate manual real-device accessibility evidence. Removing these activities does not waive the requirements above or weaken Q64. The measurable criteria and check tooling are in the [specification](../spec/presentation.md#presentation-contracts).

## Calendar-date implementation contract

The canonical [calendar-date invariant](README.md#calendar-dates-and-reminder-time) is mandatory across persistence, editing, calculations, display, migrations, export, and import. Do not derive a stored health-record date from a timezone-dependent timestamp. Keep any audit/save instants separate from the observation's assigned day. Reminder clock/instant/timezone handling is a separate concern and must not rewrite health history. Representation and libraries remain engineering choices constrained by this invariant.

## Recommended workflow and skills

Recommendations below are engineer-owned adaptations from [Meddies/LiftLog evidence](reference-agent-workflows.md) and [published practices](agent-engineering-practices-research.md), not copies of either repo's architecture or an approved dependency list.

Keep root AGENTS.md concise and route tasks to the owning domain/architecture/verification sections. Keep current rules canonical; preserve this discovery interview as rationale, not an instruction to reread every Q on every task. Reuse the root glossary and qualifying ADRs. Project workflow skills should be focused entry points with inputs, scope, outputs, verification, and stop conditions:

| Work | Intended workflow responsibility |
| --- | --- |
| Triage | Verify evidence and scope against owning code/spec; distinguish bugs from unresolved decisions; split independent outcomes only when useful. |
| Design | When product/UI direction is unresolved, compare visual concepts with relevant real states and capture reviewable evidence. Link approved direction to implementation criteria. |
| Implement | Follow an approved acceptance contract; map criteria to cheapest meaningful proof; change a bounded behavior and keep unrelated cleanup out of scope. |
| Verify/review | Inspect actual changed behavior and diff; run applicable checks; record real results, unavailable checks, and material limitations. Review depth follows consequence. |

Invoke only needed phases. A small fix does not require a new design exercise, duplicated spec, or elaborate plan. Existing global skills may supply procedures; avoid duplicating contradictory rules across local skills and docs. Final skill names and packaging follow the chosen repository workflow. Do not create issues during this discovery session.

## Candidate executable enforcement

For a TypeScript web stack, investigate strict type checking, type-aware ESLint, one formatter, unused file/export/dependency checks, a build check, meaningful behavior tests, and import-boundary checks for actual architecture. TypeScript, ESLint, Prettier, Knip, and dependency-cruiser are researched candidates, not a finalized mandatory bundle. Framework-specific rules and dependency versions follow stack selection. Avoid overlapping tools that enforce the same concern.

Prefer small supported APIs and explicit ownership over rules trying to compensate for ambiguous design. Protect the boundary between device health history and server reminder instructions. Parse/validate external inputs and backup files at boundaries. Select targeted async/error/import checks for concrete risks. Applicable privacy, prediction, accessibility, and calendar-date gates above are mandatory alongside the selected code checks. Comment lint must handle genuinely required/generated metadata and give an actionable failure without broad automatic exemptions. No arbitrary file-size, coverage, or comment-percentage quota is approved.

Provide a documented verification entry point reused by CI, with narrow feedback during iteration and one final applicable gate. Required status checks and bypass policy must match autonomous-integration requirements. Hook success alone is not merge enforcement. Branch/PR policy is an engineering decision to validate against repository capabilities; no human approval of every routine edit is implied.

## Evidence and context efficiency

Start with file discovery and narrow searches, read owning sections/tests, and expand only when new evidence justifies it. Do not reread unchanged files, dump full logs, repeat investigations, or rerun passing broad checks without a reason. Use concise durable findings and handoffs. Apply the user's model-routing/context-isolation rules for delegated work; parallelize independent bounded tasks and avoid redundant/nested investigations.

Prove observable behavior at the cheapest adequate level. Data loss, access boundaries, offline transitions, backup/restore, predictions, and reminder changes deserve stronger verification. UI concepts and consequential visual changes require actual visual inspection. Avoid tests that merely restate implementation or indiscriminate tests for reversible cosmetic changes. Report evidence rather than confidence claims.

## Decisions remaining with engineering

Choose the web framework, language/tool versions, package manager, local storage/security approach, auth/session integration, on-device backup implementation, scheduling services, and final repository/skill structure with evidence. Define metadata access/retention, data-sufficiency and uncertainty criteria, measurable accessibility acceptance, and date/DST handling as the explicit gates above require. FCM and Cloudflare direction, iPhone target, privacy/data boundaries, approved behavior, and quality policies constrain those choices. Record meaningful durable trade-offs in ADRs and surface a product question only when a real scope/privacy/UX trade-off cannot be resolved from approved requirements.
