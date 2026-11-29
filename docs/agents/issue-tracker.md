# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues in `MdMinhazChowdhury/Team-2-Fall-2026`. Use the `gh` CLI. `gh` infers the repo from `git remote -v` when run inside a clone; pass `--repo MdMinhazChowdhury/Team-2-Fall-2026` when working from a fork or outside one.

## Shell-safe commands

Teammates run these from bash and from Windows PowerShell, so the commands below are written to work in both:

- Quote every `--json` field list and every `@me`. In PowerShell an unquoted `a,b,c` becomes separate arguments, and unquoted `@me` expands to nothing.
- Pass multi-line or markdown bodies with `--body-file <path>` (or `--body-file -` to read standard input), not a heredoc or an inline `--body` containing backticks or `$`. PowerShell has no heredoc, and bash would run backtick-quoted text as a command.
- Labels must exist before they are applied. See `docs/agents/triage-labels.md`.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body-file <path>`, adding `--label "..."` as needed.
- **Read an issue**: `gh issue view <number> --json "number,title,body,state,labels,author,createdAt,comments"`. Use `--json` rather than `gh issue view --comments`: when output is not a terminal, as in an agent's shell, the plain form can print only the comments and lose the title, body and labels.
- **List issues**: `gh issue list --state open --limit 200 --json "number,title,body,labels,author,createdAt,comments" --jq '[.[] | {number, title, body, createdAt, labels: [.labels[].name], comments: [.comments[] | {author: .author.login, createdAt, body}]}]'`, with `--label "..."` and `--state` filters as needed. The default limit is 30, which hides older issues; sort oldest first in your own processing when triaging.
- **Comment on an issue**: `gh issue comment <number> --body-file <path>`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close as done**: `gh issue close <number> --reason "completed" --comment "..."`
- **Reject (wontfix, out of scope)**: `gh issue close <number> --reason "not planned" --comment "..."`. If the rejection writes a record under `.out-of-scope/`, commit and push it to the default branch first, then link to its GitHub URL in the comment, so the link resolves and later triage runs on other clones can find it.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number> --json "number,title,body,labels,author,comments"` and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh pr list` can't return the author's association, so use the REST API: `gh api "repos/MdMinhazChowdhury/Team-2-Fall-2026/pulls?state=open&per_page=100" --jq '[.[] | select(.author_association == "CONTRIBUTOR" or .author_association == "FIRST_TIME_CONTRIBUTOR" or .author_association == "NONE") | {number, title, body, author: .user.login, labels: [.labels[].name]}]'`. This keeps only external authors and drops `OWNER`/`MEMBER`/`COLLABORATOR`.
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue, with the labels the skill names (they must exist first).

## When a skill says "fetch the relevant ticket"

Run `gh issue view <number> --json "number,title,body,state,labels,author,createdAt,comments"`.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets. The `wayfinder:*` labels must be created first (see `docs/agents/triage-labels.md`).

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. `gh issue create --label "wayfinder:map" --title "..." --body-file <path>`.
- **Child ticket**: an issue linked to the map as a GitHub sub-issue: `gh api --method POST repos/MdMinhazChowdhury/Team-2-Fall-2026/issues/<map>/sub_issues -F sub_issue_id=<child-db-id>`. Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Database ids**: sub-issue and dependency endpoints take the issue's numeric **database id**, not the `#number` or `node_id`: `gh api repos/MdMinhazChowdhury/Team-2-Fall-2026/issues/<n> --jq ".id"`.
- **Blocking**: GitHub's **native issue dependencies**, the canonical, UI-visible representation. Add an edge with `gh api --method POST repos/MdMinhazChowdhury/Team-2-Fall-2026/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`. Where dependencies aren't available, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Frontier query**: list the map's children with `gh api repos/MdMinhazChowdhury/Team-2-Fall-2026/issues/<map>/sub_issues` (or the map's task list), keep the open ones, drop any with an open blocker (`gh api repos/MdMinhazChowdhury/Team-2-Fall-2026/issues/<n>/dependencies/blocked_by`, or an open issue in the `Blocked by` line) or an assignee; first in map order wins.
- **Claim**: `gh issue edit <n> --add-assignee "@me"`, the session's first write.
- **Resolve**: `gh issue comment <n> --body-file <path>` with the answer, then `gh issue close <n> --reason "completed"`, then append a context pointer (gist + link) to the map's Decisions-so-far.

The same sub-issue and blocking commands serve `/to-tickets` when it publishes tickets with native blocking relationships.
