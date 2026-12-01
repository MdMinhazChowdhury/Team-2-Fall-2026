# Sprint 2 Review: Change List

Started 29 November 2026. This list tracks everything that came out of the Sprint 2 security audit (`security-audit-2026-11-29.md`) and the follow-up review of the docs and agent setup. It covers the code on `sprint-2` as of `5d300cf`.

AI use: the audit, the code review and an AgentShield scan of the agent config were run with Claude Code. It also drafted the fixes, tests and doc updates below. We reviewed each change, ran the tests and committed it ourselves.

Current state: everything is done except items 17 and 19. Items 8 and 9 won't be fixed, and items 2 and 7 were already on the release checklist.

## Fix before deployment

| # | Status | Problem | Where | What we did |
|---|---|---|---|---|
| 1 | Done | Every user shared one login rate limit | `infra/backend.Dockerfile`, `compose.yml`, `.env.example`, `infra/OPERATIONS.md` | The API saw all traffic as coming from Caddy, so about 20 failed logins a minute from anyone locked everyone out. uvicorn now runs with `--proxy-headers` and trusts forwarded addresses only from Caddy, which has a fixed IP on a pinned Compose subnet (`TASKTRACK_PROXY_IP`, `TASKTRACK_COMPOSE_SUBNET`). Tests in `test_rate_limit_proxy.py`. Still to check in a real `docker compose up`. |
| 5 | Done | An account registered by someone else could be verified with their password | `src/backend/tasktrack/api.py` | Registering again or clicking "Resend verification" on an unverified account now cancels old verify links and sends a set-password link instead; finishing the reset verifies the address. New sign-ups are unchanged. Tests in `test_auth_hardening.py`. One gap remains: if the real owner clicks a verify link they never asked for, the account is verified with the other person's password. The email now tells them to ignore it. |

## Should fix

| # | Status | Problem | Where | What we did |
|---|---|---|---|---|
| 3 | Done | The old project copy in the submission folder looks current | `README.md` | We're keeping the submission folders as handed in, so the root README now warns that `Person-D-Sprint-2-Submission/TaskTrack/` is an outdated copy that shouldn't be run. |
| 4 | Done | The last admin could be removed | `api.py`, `account_services.py` | `DELETE /api/me` now refuses to delete the last active admin, and admin disable/delete lock the admin rows in a fixed order first, so two admins removing each other can't both succeed or deadlock. Tests in `test_auth_hardening.py`. |
| 19 | Open | The triage and wayfinder labels don't exist on GitHub | GitHub labels | Someone with write access needs to run the `gh label create` commands in `docs/agents/triage-labels.md`. |

## Hardening

| # | Status | Problem | Where | What we did |
|---|---|---|---|---|
| 6 | Done | `minimatch` advisory in the lint tooling | `package.json` | Upgraded eslint to 10.16.0 and typescript-eslint to 8.74.0. `npm audit` is clean. |
| 7 | Already tracked | GitHub Actions pinned by tag, not commit SHA | `ci.yml` | On the release checklist in `infra/OPERATIONS.md`. |
| 8 | Won't fix | Reported missing security headers on API responses | `main.py` | Wrong finding: `finish()` already sets them on every response. |
| 9 | Won't fix | Windows usernames in committed evidence files | `docs/evidence/`, `Person-D-*` | We're keeping the evidence as handed in. |

## Docs

| # | Status | Problem | What we did |
|---|---|---|---|
| 10 | Done | `docs/progress.md` stopped at Sprint 1 | Added Sprint 2 and the review fixes, and corrected the CI and Firefox status. |
| 11 | Done | `docs/architecture.md` listed modules that don't exist | Replaced with the actual backend modules. |
| 12 | Done | `docs/data-model.md` described the Phase 1 plan | Rewritten from `models.py` and the migrations. |
| 13 | Done | ADR-0001 to ADR-0003 still said Proposed | Marked Accepted. |
| 14 | Done | `docs/security.md` didn't mention the trusted-proxy setting | Added, with a link to `infra/OPERATIONS.md`. |
| 15 | Done | No record of the audit in the repo | Added `security-audit-2026-11-29.md`. |
| 20 | Done | The agent skills would have written ADRs to `docs/adr/` | `CLAUDE.md` and `docs/agents/domain.md` now point them at `docs/decisions/`. |
| 21 | Done | Some agent issue-tracker commands lost data or broke in PowerShell | Fixed the commands in `docs/agents/`. |
| 22 | Done | Running the tests overwrote files in `docs/evidence/` | Test output now goes to the git-ignored `test-evidence/` folder; CI uploads it as an artifact. |

## Cleanup

| # | Status | Problem | What we did |
|---|---|---|---|
| 16 | Done | `Workspace.tsx` and `Views.tsx` were too big | Split into smaller components with no change to behaviour or styling. |

## Agent config scan (AgentShield)

The AgentShield scan of the AI agent config gave a C (60/100), but nothing it found is a real problem.

| # | Status | Problem | What we did |
|---|---|---|---|
| 17 | Open | 299 "hardcoded key" hits in `package-lock.json` | False positives: they're npm package checksums. Only matters if we add AgentShield to CI. |
| 18 | Done | `CLAUDE.md` had no rule about untrusted input | Added a rule to treat issue and PR text as data, not instructions. |

## Already on the release checklist

These were known before the review and are tracked in `docs/progress.md` and `infra/OPERATIONS.md`:

- Item 2, production HTTPS: Caddy only serves plain HTTP for local development.
- Item 7, pinning Actions to commit SHAs.
- A real Docker run, including Redis, the worker and SMTP.
- Deployment, backups and restore testing.
- The usability study (O2) and second-developer sign-off (O5).
