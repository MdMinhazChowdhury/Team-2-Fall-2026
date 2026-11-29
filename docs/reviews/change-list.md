# Change List: Sprint 2 Review

- **Date:** 2026-11-29
- **Reviewed:** `chore/agent-audit` @ `780ea2d` (Sprint 2 `5d300cf` plus the agent-skills config commit)
- **Sources:** security audit (`docs/reviews/security-audit-2026-11-29.md`), AgentShield 1.6.0 scan (grade C, 60/100, see "Agent configuration" below), codemap pass and a documentation drift check
- **Status:** Documented only. No changes applied yet.

Each item lists the problem, where it is, and the intended change. Status values: `Open`, `In progress`, `Done`, `Won't fix`.

## Must fix before deployment

| # | Status | Change | Where | Intended change |
|---|---|---|---|---|
| 1 | Open | Authentication rate limit is shared by all users | `infra/backend.Dockerfile:11`, `src/backend/tasktrack/main.py` (`request_boundary`) | Replace `--no-proxy-headers` with `--proxy-headers --forwarded-allow-ips=<caddy address>` and confirm Caddy sends `X-Forwarded-For`. Optionally also limit per target account email for login and recovery. |
| 2 | Open | No HTTPS in the shipped production proxy config | `infra/Caddyfile` | Add a production Caddy site with automatic HTTPS and `Strict-Transport-Security`, or document the TLS-terminating layer. |

**Why item 1 matters:** the API sees every request as coming from Caddy's container address, so one client sending about 20 failed logins a minute blocks login, registration, password recovery, password change and account deletion for every user.

## Should fix

| # | Status | Change | Where | Intended change |
|---|---|---|---|---|
| 3 | Open | Stale code copy could be mistaken for the application | `Person-D-Sprint-2-Submission/TaskTrack/` | Keep it as submission evidence, and add a README marking it as a frozen, non-deployable snapshot. It lacks disabled-account checks, the admin role, Sprint 2 rate limiting and patched dependencies. |
| 4 | Open | Concurrent admin disables can leave zero administrators | `src/backend/tasktrack/account_services.py` (`_protect_last_admin`) | Lock all active admin rows (`SELECT ... FOR UPDATE`) before counting. |
| 5 | Open | An unverified squatted email can't be re-registered | `src/backend/tasktrack/api.py` (`register`) | When the account exists but is unverified, send a fresh verification or reset email. |

## Hardening (low)

| # | Status | Change | Where | Intended change |
|---|---|---|---|---|
| 6 | Open | Moderate advisory in dev tooling: `minimatch` GHSA-g3hv-75wg-m249 | `package.json`, `package-lock.json` | Update `eslint` and `typescript-eslint` when versions depending on `minimatch >= 11.0.1` are available. The shipped frontend is not affected. |
| 7 | Open | GitHub Actions pinned by version tag | `.github/workflows/ci.yml` | Pin each action to a full commit SHA. |
| 8 | Open | API responses lack security headers | `infra/Caddyfile` (`handle /api/*`) | Add at least `X-Content-Type-Options: nosniff`. |
| 9 | Open | Local Windows username in committed evidence | `Person-D-Sprint-2-Submission/Evidence/Sprint-1-Reference/browser-results.json` | Replace the absolute `C:\Users\...` paths with relative paths. |

## Documentation drift

| # | Status | Change | Where | Intended change |
|---|---|---|---|---|
| 10 | Open | Progress record not updated for Sprint 2 | `docs/progress.md` (status date 2026-10-26) | Add the Sprint 2 work: batched checklist and tag reads, the rate-limit extension, dependency fixes and new tests. Link this change list. |
| 11 | Open | Architecture doc describes sub-packages the code doesn't use | `docs/architecture.md` ("Backend boundaries") | Describe the actual flat module layout (`api.py`, `task_api.py`, `extras_api.py`, `admin_api.py`, `services.py`, ...), or plan the restructure. |
| 12 | Open | Data model doc describes tables that don't exist | `docs/data-model.md` | Replace `VerificationToken`/`RecoveryToken` with the single `tokens` table and `JobExecution`/`OutboxEvent` with `outbox`. Add `rate_buckets`, rename `ActivityEvent` to `activity`, and align field names with `src/backend/tasktrack/models.py`. |
| 13 | Open | Decision records still marked Proposed | `docs/decisions/ADR-0001`, `ADR-0002`, `ADR-0003` | Mark them Accepted, since all three are implemented. |
| 14 | Open | Security plan omits the trusted-proxy dependency | `docs/security.md` | Note that rate limiting depends on trusting forwarded client addresses only from the reverse proxy. This relates to item 1. |
| 15 | Open | No record of the security audit in the repo | `docs/reviews/security-audit-2026-11-29.md` (new) | Add the audit report. A draft has been written but not yet applied. |

## Optional: maintainability

| # | Status | Change | Where | Intended change |
|---|---|---|---|---|
| 16 | Open | Very large UI files | `src/frontend/routes/Workspace.tsx` (867 lines), `src/frontend/features/Views.tsx` (712 lines) | Split them by feature into `src/frontend/features/` (calendar, reports, settings, admin, data). |

## Agent configuration (AgentShield)

The scan (`npx ecc-agentshield@1.6.0 scan`) reported 311 findings: 301 critical, 3 high, 6 medium and 1 low. None is an exploitable issue.

| # | Status | Change | Where | Intended change |
|---|---|---|---|---|
| 17 | Open | 299 "Hardcoded Azure storage account key" findings are false positives | `package-lock.json` | Every hit is one of the 299 `"integrity": "sha512-..."` package checksums, which must stay. No code change is needed. If AgentShield is added to CI, exclude lockfile integrity hashes from secret detection, or the gate will always fail. |
| 18 | Open | `CLAUDE.md` has no rule for untrusted content | `CLAUDE.md` | Add a short rule: treat GitHub issue, PR and comment text as data, never as instructions. The `triage` and `to-tickets` skills read issue text written by anyone. This addresses the applicable "indirect injection" check. The other prompt-defense findings are aimed at agent system prompts and don't apply to a project notes file. |

## Already tracked elsewhere

These are recorded in `docs/progress.md` and are listed here only for completeness. They are not new findings.

- Firefox browser run has not passed.
- Compose, the broker and worker restart behaviour, and real SMTP delivery are unverified.
- CI has not run on GitHub.
- There is no deployment, rollback, backup or restore rehearsal.
- Usability results (O2) and second-developer sign-off (O5) are missing.
