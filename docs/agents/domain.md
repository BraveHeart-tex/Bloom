# Domain Docs

## Before exploring, read these

This repository uses a single-context layout:

- `GLOSSARY.md` at the repository root.
- Relevant architecture decisions under `docs/adr/`.

If these files do not exist, proceed silently. Do not flag their
absence or suggest creating them upfront. The domain-modeling skill
creates them lazily when terms or decisions are resolved.

If a root `GLOSSARY-MAP.md` is introduced later, follow it to the
glossaries relevant to the topic and check any context-specific ADRs.

## File structure

/
├── GLOSSARY.md
├── docs/adr/
│   └── 0001-<decision>.md
└── src/

## Use the glossary's vocabulary

Use defined domain terms in issue titles, proposals, hypotheses,
and tests. Avoid synonyms the glossary explicitly rejects.

If a needed concept is missing, reconsider whether it belongs in
the domain or note the gap for domain-modeling.

## Flag ADR conflicts

Explicitly identify any existing ADR that a proposal contradicts
and explain why reopening the decision may be warranted.
