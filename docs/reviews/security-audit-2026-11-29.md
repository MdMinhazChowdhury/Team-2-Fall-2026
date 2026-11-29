# Security Audit: Sprint 2

- **Date:** 2026-11-29
- **Scope:** `chore/agent-audit` @ `780ea2d` (Sprint 2 `5d300cf` plus the agent-skills config commit)
- **Method:** Manual source review of the backend, frontend, infrastructure and CI configuration, plus dependency scans. The application was not run, and no live testing was performed.
- **Result:** No critical or high-severity findings. One medium-severity issue needs fixing before deployment, one medium-severity deployment gap is already tracked, and there are several low-severity items.

## Summary

| # | Severity | Finding | Location |
|---|---|---|---|
| 1 | Medium | Authentication rate limit is shared by all clients | `infra/backend.Dockerfile:11`, `src/backend/tasktrack/main.py` |
| 2 | Medium | The shipped proxy config serves no HTTPS | `infra/Caddyfile` |
| 3 | Low | Stale code snapshot inside the submission folder | `Person-D-Sprint-2-Submission/TaskTrack/` |
| 4 | Low | Last-administrator protection has a race | `src/backend/tasktrack/account_services.py` |
| 5 | Low | An unverified squatted email blocks re-registration | `src/backend/tasktrack/api.py` (`register`) |
| 6 | Low | Moderate advisory in development tooling | `package-lock.json` (`minimatch`) |
| 7 | Low | Minor hardening gaps | CI, Caddy, evidence files |

## Findings

### 1. Authentication rate limit is shared by all clients (Medium)

The API runs behind Caddy with `uvicorn ... --no-proxy-headers` (`infra/backend.Dockerfile:11`). The rate limiter keys on `request.client.host` (`main.py`, `request_boundary`), which is therefore always Caddy's container address. All users share a single bucket of `TASKTRACK_RATE_LIMIT` (default 20) requests per minute.

Rate-limited routes: every `POST /api/auth/*` (login, register, verify, resend, forgot, reset), plus `POST /api/me/password` and `DELETE /api/me` (added in Sprint 2).

**Impact:** One client sending about 20 failed logins a minute blocks login, registration, password recovery, password change and account deletion for every user. Brute-force resistance is not reduced. The issue is availability.

**Fix:** Enable proxy headers only from the trusted proxy, for example `--proxy-headers --forwarded-allow-ips=<caddy address>`, and confirm Caddy sets `X-Forwarded-For`. Optionally also rate-limit per target account email for the login and recovery routes. The existing code comment already notes that proxy headers must be trusted only from the configured reverse proxy.

### 2. The shipped proxy config serves no HTTPS (Medium, already tracked)

`infra/Caddyfile` listens on plain HTTP `:8080`, with no TLS site or HSTS header. The application refuses to start in production without an `https://` public origin (`config.py`), but the shipped config cannot serve HTTPS itself. `docs/progress.md` lists production HTTPS as incomplete.

**Fix:** Before deployment, add a production Caddy site with automatic HTTPS and `Strict-Transport-Security`, or document the TLS-terminating layer in front of it.

### 3. Stale code snapshot inside the submission folder (Low)

`Person-D-Sprint-2-Submission/TaskTrack/` contains a full project copy taken before the Sprint 1 Person B account work. Compared with the real source it lacks:

- disabled-account enforcement (`security.py` `current_account`, and the login check in `api.py`)
- the administrator role and `admin_api.py`
- Sprint 2's extended rate limiting
- the patched `dnspython` and `opentelemetry-api` pins

It includes its own `compose.yml`, Dockerfiles and lockfiles. Its CI workflow does not run on GitHub, because GitHub only reads workflows from the root `.github/workflows`.

**Impact:** Anyone who runs or deploys from that folder gets the weaker code.

**Fix:** Keep it as submission evidence, but add a short README marking it as a frozen, non-deployable snapshot.

### 4. Last-administrator protection has a race (Low)

`_protect_last_admin` counts active administrators without locking the other administrator rows. If two administrators disable or delete each other at the same time, both requests can see two active administrators and succeed, leaving none.

**Fix:** Lock all active administrator rows (`SELECT ... FOR UPDATE`) before counting, or use a serializable transaction. Recovery is possible today through `python -m tasktrack.admin_cli promote <email>`.

### 5. An unverified squatted email blocks re-registration (Low)

If someone registers an address they do not own and never verifies it, the real owner's later `register` call does nothing, and no email is sent. The owner must use password reset and then resend verification.

**Impact:** Friction only. This is not a takeover, because a password reset deletes all sessions and tokens and replaces the squatter's password.

**Fix:** When `register` finds an existing unverified account, send a fresh verification or reset email to the address.

### 6. Moderate advisory in development tooling (Low)

`npm audit` reports 9 moderate findings, all from one advisory: `minimatch` GHSA-g3hv-75wg-m249 (denial of service via glob amplification, affecting `>=7.0.0 <11.0.1`). It comes in through `eslint` and `typescript-eslint`. `npm audit --omit=dev` reports 0, so the shipped frontend is not affected. CI uses `--audit-level=high` and will not fail on it.

**Fix:** Update `eslint` and `typescript-eslint` when versions depending on `minimatch >= 11.0.1` are available.

### 7. Minor hardening gaps (Low)

- GitHub Actions are pinned by version tag (for example `actions/checkout@v5`) rather than by commit SHA.
- Caddy's security headers (CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`) are applied to static files only, not to `/api/*` responses. Adding `X-Content-Type-Options: nosniff` to API responses is cheap.
- `Person-D-Sprint-2-Submission/Evidence/Sprint-1-Reference/browser-results.json` contains absolute Windows paths that include a local username. Replace them with relative paths if that matters.

## Controls verified

- **Passwords:** Argon2id (`time_cost=3`, `memory_cost=64 MiB`, `parallelism=4`), rehashed on login when parameters change. A dummy-hash comparison keeps login timing equal for unknown emails. The minimum length is 12.
- **Account enumeration:** register, resend-verification and forgot-password return the same response whether or not the account exists.
- **Sessions:** 48-byte random secrets in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production). Only a SHA-256 hash is stored. The session is rotated at login. All sessions are revoked on password change, password reset, account disable and account deletion.
- **CSRF:** every router depends on `csrf`. Non-GET requests require `Origin` to equal the configured public origin, plus a double-submit token whose HMAC is checked with `compare_digest`.
- **Email tokens:** 48-byte random values, hashed at rest, scoped by purpose, single-use (locked with `FOR UPDATE`) and expiring after one hour. They are delivered in the URL fragment so they stay out of logs and `Referer` headers.
- **Account isolation:** `services.owned()` filters every record load by `account_id`, and an ID from another account returns 404. This holds for lists, tasks, tags, checklists, bulk actions, reminders, recurrence, notifications, sessions, activity, imports and exports. Composite foreign keys keep child rows in the parent's account. `details_many` rejects mixed-account batches.
- **Administration:** `current_admin` and `AccountService.require_admin` are enforced on the server. Administrators can manage account metadata only, never another user's private task data. Self-disable, self-delete and last-administrator removal are blocked, subject to the race in finding 4.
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
