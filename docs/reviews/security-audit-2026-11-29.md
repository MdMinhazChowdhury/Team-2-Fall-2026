# Security Audit: Sprint 2

- **Date:** 2026-11-29
- **Scope:** the Sprint 2 code (`sprint-2` at `5d300cf`) plus the agent-skills config
- **Method:** Source review of the backend, frontend, infrastructure and CI configuration, done with Claude Code (an AI coding assistant) and reviewed by the team, plus `pip-audit` and `npm audit` scans. The application was not run, and no live testing was done.
- **Result:** No critical or high-severity findings. Two medium-severity issues need fixing before deployment, one medium-severity deployment gap is already tracked, and there are several low-severity items.
- **Revised:** 2026-11-29, after a follow-up review of this report. Findings 1 to 7 and the "Administration" control were corrected; see "Revisions" at the end.

## Summary

| # | Severity | Finding | Location |
|---|---|---|---|
| 1 | Medium | Authentication rate limit is shared by all clients | `infra/backend.Dockerfile:11`, `src/backend/tasktrack/main.py` |
| 2 | Medium | The shipped proxy config serves no HTTPS | `infra/Caddyfile` |
| 3 | Low | Stale code snapshot inside the submission folder | `Person-D-Sprint-2-Submission/TaskTrack/` |
| 4 | Low | The last administrator can be removed | `src/backend/tasktrack/account_services.py`, `src/backend/tasktrack/api.py` (`delete_account`) |
| 5 | Medium | A squatted unverified account can be verified with the squatter's password | `src/backend/tasktrack/api.py` (`register`, `resend`, `verify`) |
| 6 | Low | Moderate advisory in development tooling | `package-lock.json` (`minimatch`) |
| 7 | Low | Minor hardening gaps | CI, Caddy, evidence files |

## Findings

### 1. Authentication rate limit is shared by all clients (Medium)

The API runs behind Caddy with `uvicorn ... --no-proxy-headers` (`infra/backend.Dockerfile:11`). The rate limiter keys on `request.client.host` (`main.py`, `request_boundary`), which is therefore always Caddy's container address. All users share a single bucket of `TASKTRACK_RATE_LIMIT` (default 20) requests per minute.

Rate-limited routes: every `POST /api/auth/*` (login, register, verify, resend, forgot, reset), plus `POST /api/me/password` and `DELETE /api/me` (added in Sprint 2).

**Impact:** One client sending about 20 failed logins a minute blocks login, registration, password recovery, password change and account deletion for every user. Brute-force resistance is not reduced. The issue is availability.

**Fix:** Trust forwarded headers only from the reverse proxy. uvicorn's `--forwarded-allow-ips` accepts only IP addresses or CIDR ranges (a service name such as `web` silently never matches), and Caddy's address on the default Compose network is not fixed. So pin a subnet for the Compose network and start uvicorn with `--proxy-headers --forwarded-allow-ips=<that CIDR>`. Caddy's `reverse_proxy` already sets `X-Forwarded-For`; if another proxy terminates TLS in front of Caddy, also configure Caddy's `trusted_proxies`. Optionally also rate-limit per target account email for the login and recovery routes. `infra/OPERATIONS.md` already says to configure a single trusted proxy before relying on per-client rate limiting.

### 2. The shipped proxy config serves no HTTPS (Medium, already tracked)

`infra/Caddyfile` listens on plain HTTP `:8080`, with no TLS site or HSTS header. The application refuses to start in production without an `https://` public origin (`config.py`), but the shipped config cannot serve HTTPS itself. `docs/progress.md` lists production HTTPS as incomplete.

**Fix:** Before deployment, add a production Caddy site with automatic HTTPS and `Strict-Transport-Security`, or document the TLS-terminating layer in front of it. Caddy's automatic HTTPS also needs `compose.yml` changes: publish ports 80 and 443 for the certificate challenge, and persist Caddy's `/data` and `/config` in named volumes so certificates survive container re-creation. `infra/OPERATIONS.md` already lists production HTTPS as a release check.

### 3. Stale code snapshot inside the submission folder (Low)

`Person-D-Sprint-2-Submission/TaskTrack/` contains a full project copy taken before the Sprint 1 Person B account work. Compared with the real source it lacks:

- disabled-account enforcement (`security.py` `current_account`, and the login check in `api.py`)
- the administrator role and `admin_api.py`
- Sprint 2's extended rate limiting
- the patched `dnspython` and `opentelemetry-api` pins

It includes its own `compose.yml`, Dockerfiles and lockfiles. Its CI workflow does not run on GitHub, because GitHub only reads workflows from the root `.github/workflows`.

**Impact:** Anyone who runs or deploys from that folder gets the weaker code.

**Fix:** Keep it as submission evidence. Its READMEs currently present it as current: `Person-D-Sprint-2-Submission/README.md` says "The updated project source is in TaskTrack", and `TaskTrack/README.md` gives `docker compose up --build` steps. Edit both to say the copy is a frozen, outdated snapshot that must not be run or deployed.

### 4. The last administrator can be removed (Low)

There are two paths:

- **Self-deletion:** `DELETE /api/me` (`api.py`, `delete_account`) deletes any account after a password check and never calls `_protect_last_admin`, so the only active administrator can delete their own account in one request.
- **Race:** `_protect_last_admin` counts active administrators without locking the other administrator rows. If two administrators disable or delete each other at the same time, both requests can see two active administrators and succeed, leaving none.

**Fix:**

- Apply the last-administrator check in `DELETE /api/me` as well.
- Lock the active administrator rows in a fixed order before locking the target row, for example `select(Account.id).where(Account.role == "ADMIN", Account.active.is_(True)).order_by(Account.id).with_for_update()`, and count the returned rows in Python. PostgreSQL rejects `FOR UPDATE` on an aggregate such as `count(*)`, and `set_active` and `delete_account` already lock the target row first (`_account(..., lock=True)`), so locking the other administrators afterwards would deadlock exactly this case. A transaction-scoped advisory lock taken before any row lock also works.

Recovery is possible today through `python -m tasktrack.admin_cli promote <email>`.

### 5. A squatted unverified account can be verified with the squatter's password (Medium)

If someone registers an address they do not own, the account keeps the squatter's password. The real owner's later `register` call does nothing and sends no email, because `register` returns early for an existing address. `verify` only sets `verified_at`, and `POST /api/auth/verification` ("Resend verification" in the UI) sends a verification link for any unverified account.

**Impact:** Account takeover. An attacker registers `owner@example.com` with password P. The owner, unable to register, clicks "Resend verification" and then the emailed link. The account is now verified with P: the owner's own password fails, and the attacker logs in to a verified account under the owner's address. The attacker keeps access until the owner finds password reset, which replaces the password and deletes all sessions.

**Fix:** Never verify an account whose password the address owner did not set. When `register` or `POST /api/auth/verification` finds an existing unverified account, send a set-password (reset) link instead of a verification link, and have `reset` also set `verified_at`, since completing it proves control of the address. Alternatively, replace the unverified account's password hash with the new registration's and delete its outstanding tokens before sending verification.

### 6. Moderate advisory in development tooling (Low)

`npm audit` reports 9 moderate findings, all from one advisory: `minimatch` GHSA-g3hv-75wg-m249 (denial of service via glob amplification, affecting `>=7.0.0 <11.0.1`). It comes in through `eslint` and `typescript-eslint`. `npm audit --omit=dev` reports 0, so the shipped frontend is not affected. CI uses `--audit-level=high` and will not fail on it.

**Fix:** Fixed versions are already published. The repo pins `eslint` 10.13.0 and `typescript-eslint` 8.72.0. eslint 10.15.0 and later depend on `minimatch ^11.0.5`, and typescript-eslint 8.73.0 and later depend on `^11.0.1` through `@typescript-eslint/typescript-estree`. Upgrade both, regenerate `package-lock.json`, and re-run `npm audit`.

### 7. Minor hardening gaps (Low)

- GitHub Actions are pinned by version tag (for example `actions/checkout@v5`) rather than by commit SHA. `infra/OPERATIONS.md` already requires pinning commit SHAs before a production release.
- API responses already carry security headers: `finish()` in `main.py` adds `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Cache-Control: no-store` and a CSP to every response, plus HSTS in production. Only responses that Caddy generates itself, such as 413 or 502, lack them. If that matters, use Caddy's set-if-absent form (`header ?X-Content-Type-Options nosniff`) so API responses don't get the header twice.
- Absolute Windows paths that include local usernames (`C:\Users\...`, also written `C:\\Users\\` and `C:/Users/`) appear in about 29 tracked files, across `docs/evidence/`, `docs/person-c/`, `docs/person-d/`, `Person-D-Submission/` and `Person-D-Sprint-2-Submission/`, and in six entries of `Person-D-Submission.zip`. Find them with `git grep -l -i -E 'C:[\\/]+Users'`, replace them with relative paths, and rebuild the zip if that matters. Git history keeps the old values unless it is rewritten.

## Controls verified

- **Passwords:** Argon2id (`time_cost=3`, `memory_cost=64 MiB`, `parallelism=4`), rehashed on login when parameters change. A dummy-hash comparison keeps login timing equal for unknown emails. The minimum length is 12.
- **Account enumeration:** register, resend-verification and forgot-password return the same response whether or not the account exists.
- **Sessions:** 48-byte random secrets in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production). Only a SHA-256 hash is stored. The session is rotated at login. All sessions are revoked on password change, password reset, account disable and account deletion.
- **CSRF:** every router depends on `csrf`. Non-GET requests require `Origin` to equal the configured public origin, plus a double-submit token whose HMAC is checked with `compare_digest`.
- **Email tokens:** 48-byte random values, hashed at rest, scoped by purpose, single-use (locked with `FOR UPDATE`) and expiring after one hour. They are delivered in the URL fragment so they stay out of logs and `Referer` headers.
- **Account isolation:** `services.owned()` filters every record load by `account_id`, and an ID from another account returns 404. This holds for lists, tasks, tags, checklists, bulk actions, reminders, recurrence, notifications, sessions, activity, imports and exports. Composite foreign keys keep child rows in the parent's account. `details_many` rejects mixed-account batches.
- **Administration:** `current_admin` and `AccountService.require_admin` are enforced on the server. Administrators can manage account metadata only, never another user's private task data. Administrators can't disable or delete themselves through the admin API, and the admin API blocks removing the last active administrator, subject to the race in finding 4. `DELETE /api/me` does not apply that check (finding 4).
- **Input handling:**
  - Every schema field is length-bounded.
  - Request bodies are capped at 2 MiB, by the middleware and by Caddy.
  - Search escapes `LIKE` wildcards.
  - Imports are fully validated, previewed and applied in one transaction, with item limits of 100 lists, 500 tags and 5,000 tasks.
  - There is no raw SQL beyond `SELECT 1`.
- **Errors:** validation, conflict and storage errors return generic messages with a request ID, never stack traces or SQL. The API docs are disabled in production.
- **Background work:** Celery uses JSON-only serialization (no pickle). Idempotency comes from database uniqueness keys. Queued email is encrypted with Fernet, and production requires an independent `TASKTRACK_EMAIL_KEY`. Reminder emails do not include task titles.
- **Configuration:** production startup fails without an HTTPS origin, a session secret of at least 48 characters that isn't the development default, and an email key. A fixed test clock is only accepted when `TASKTRACK_ENV=test`.
- **Infrastructure:** PostgreSQL and Redis are not published on host ports. The web proxy and Mailpit bind to `127.0.0.1` only. The backend container runs as a non-root user. CI runs with `permissions: contents: read`.
- **Frontend:** no `dangerouslySetInnerHTML`, `innerHTML`, `eval` or dynamic `href` sinks. The CSP is `default-src 'self'` with `frame-ancestors 'none'`.
- **Secrets:** no committed `.env` files, keys or credentials. The only matches are `.env.example` placeholders, the CI-only database password `tasktrack-test-only`, and test fixtures.
- **Dependencies:** `pip-audit -r requirements.lock` found no known vulnerabilities. `npm audit --omit=dev` found 0 vulnerabilities.

## Not covered

- dynamic testing against a running instance (no Docker available), including the worker and broker
- review of test code
- the production hosting, SMTP provider, backup and TLS configuration, which do not exist yet

## Revisions

A follow-up review of this report on 2026-11-29 found errors, corrected above:

- **Finding 1:** the fix now explains that `--forwarded-allow-ips` needs an IP or CIDR, and that Caddy's Compose address isn't fixed.
- **Finding 2:** the fix now includes the `compose.yml` changes automatic HTTPS needs.
- **Finding 3:** the fix now targets the existing READMEs, which describe the copy as current.
- **Finding 4:** added the `DELETE /api/me` self-deletion path, and replaced the proposed lock, which PostgreSQL would reject or which would deadlock.
- **Finding 5:** raised from Low to Medium. The original "not a takeover" reasoning was wrong, and the proposed "fresh verification email" fix would have caused the takeover.
- **Finding 6:** fixed versions were already published.
- **Finding 7:** the claim that API responses lack security headers was wrong, and the Windows-path item named 1 file instead of about 29.
