# Domain Docs

How the engineering skills should consume and write this repo's domain documentation.

## Before exploring, read these

- **`CONTEXT.md`** at the repo root, if it exists. It is the domain glossary and is created lazily, so it may not exist yet.
- **`docs/decisions/`**: read the ADRs that touch the area you're about to work in.

If a file doesn't exist, **proceed silently**. Don't flag its absence, and don't suggest creating it upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates `CONTEXT.md` and new ADRs lazily, when terms or decisions actually get resolved, following the rules below.

This is a single-context repo. There is no `CONTEXT-MAP.md`.

## Writing ADRs

These rules override the generic layout in the skills. `domain-modeling/ADR-FORMAT.md` and `improve-codebase-architecture` say `docs/adr/` and `0001-slug.md`; in this repo use the following instead.

- **Location:** `docs/decisions/` only. Never create `docs/adr/`.
- **File name:** `ADR-NNNN-<kebab-case-title>.md`. NNNN is the highest existing number plus one; the next is `ADR-0004`.
- **Format:** match the existing ADRs:

  ```markdown
  # ADR NNNN Title in Title Case

  - **Status:** Proposed
  - **Date:** YYYY-MM-DD

  ## Context

  ## Decision

  ## Consequences
  ```

  Add an `## Alternatives considered` section when alternatives were weighed, as ADR-0002 does.

## File structure

```
/
├── CONTEXT.md                      ← created lazily; may not exist yet
├── docs/decisions/
│   ├── ADR-0001-modular-monolith.md
│   ├── ADR-0002-durable-background-jobs.md
│   └── ADR-0003-server-managed-sessions.md
└── src/
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `CONTEXT.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0001 (modular monolith), but worth reopening because…_
