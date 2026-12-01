# Triage Labels

The skills speak in terms of seven triage roles: two category roles and five state roles. This file maps those roles to the label strings used in this repo's issue tracker.

| Role in mattpocock/skills | Kind | Label in our tracker | Meaning |
| --- | --- | --- | --- |
| `bug` | Category | `bug` | Something is broken |
| `enhancement` | Category | `enhancement` | New feature or improvement |
| `needs-triage` | State | `needs-triage` | Maintainer needs to evaluate this issue |
| `needs-info` | State | `needs-info` | Waiting on reporter for more information |
| `ready-for-agent` | State | `ready-for-agent` | Fully specified, ready for an AFK agent |
| `ready-for-human` | State | `ready-for-human` | Requires human implementation |
| `wontfix` | State | `wontfix` | Will not be actioned |

Every triaged issue carries exactly one category label and one state label. When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

## Labels must exist first

`gh` never creates labels on the fly: `gh issue create --label X` and `gh issue edit --add-label X` fail with `'X' not found` when the label is missing. As of 2026-11-29 the repo has GitHub's default labels (including `bug`, `enhancement` and `wontfix`), but not `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` or the `wayfinder:*` labels used in `docs/agents/issue-tracker.md`.

Someone with write access creates them once. `--force` makes each command safe to re-run, and the commands work in bash and PowerShell:

```
gh label create "needs-triage" --color "FBCA04" --description "Maintainer needs to evaluate this issue" --force
gh label create "needs-info" --color "D4C5F9" --description "Waiting on reporter for more information" --force
gh label create "ready-for-agent" --color "0E8A16" --description "Fully specified, ready for an AFK agent" --force
gh label create "ready-for-human" --color "1D76DB" --description "Requires human implementation" --force
gh label create "wayfinder:map" --color "5319E7" --description "Wayfinder map issue" --force
gh label create "wayfinder:research" --color "C5DEF5" --description "Wayfinder research ticket" --force
gh label create "wayfinder:prototype" --color "C5DEF5" --description "Wayfinder prototype ticket" --force
gh label create "wayfinder:grilling" --color "C5DEF5" --description "Wayfinder grilling ticket (needs a human)" --force
gh label create "wayfinder:task" --color "C5DEF5" --description "Wayfinder task ticket" --force
```

If a skill reports that a label is not found, stop and ask the maintainer to run these commands rather than publishing without the label.

To use different label names, edit the "Label in our tracker" column, and the commands above to match.
