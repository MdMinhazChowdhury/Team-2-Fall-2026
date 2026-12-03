# TaskTrack

[![Verify TaskTrack](https://github.com/MdMinhazChowdhury/Team-2-Fall-2026/actions/workflows/ci.yml/badge.svg)](https://github.com/MdMinhazChowdhury/Team-2-Fall-2026/actions/workflows/ci.yml)

TaskTrack is a web-based personal task manager for students and individual users. It provides private accounts, task lists, priorities, deadlines, checklists, tags, recurrence, reminders, a calendar, search and filters, bulk actions, activity history, reports, a 30-day Trash and validated import/export.

It is built as a modular monolith: a React and TypeScript frontend, a FastAPI backend, a Celery worker for scheduled and background work, PostgreSQL as the system of record, and Redis as the job broker, served behind a same-origin Caddy proxy.

> **Status:** Sprint 2 complete, with the [Sprint 2 security review](docs/reviews/change-list.md) fixes applied. CI passes, including browser tests in Chrome, Chromium and Firefox. Production deployment is not done yet; see [Project status](#project-status).

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Factory Pattern](#factory-pattern)
- [Team and contributions](#team-and-contributions)
- [Screenshots](#screenshots)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Testing and quality checks](#testing-and-quality-checks)
- [Continuous integration](#continuous-integration)
- [Security](#security)
- [Behavior and limits](#behavior-and-limits)
- [Project status](#project-status)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Submission snapshots](#submission-snapshots)
- [AI assistance](#ai-assistance)
- [License](#license)

## Features

**Accounts and security**
- Registration with email verification, login, logout, password recovery and password change
- Argon2id password hashing, opaque server-side sessions (only hashes stored), CSRF protection and per-client rate limiting
- Session listing and revocation, timezone and notification preferences, and account deletion
- Role-based administration: create, list, enable, disable and delete accounts, with session revocation and protection for the last active administrator

**Tasks**
- Private lists and tasks with descriptions, due dates, Low/Medium/High priority and To Do/In Progress/Completed status, including reopening
- Checklists, personal tags, combined search and filters, sorting and pagination
- Bulk complete, move, reprioritize and move to Trash
- Confirmed deletion, 30-day Trash recovery and permanent deletion
- Optimistic concurrency: stale edits are rejected instead of silently overwriting

**Planning and insight**
- Dashboard of tasks due today, upcoming, overdue and completed
- Monthly and weekly calendar, with an agenda view on small screens
- Completion reports over a date range, and per-task activity history

**Automation**
- Daily, weekly and monthly recurrence in the account's timezone, with optional end dates
- Reminders with in-app notifications and optional email
- Durable scheduling: database uniqueness keys prevent duplicate occurrences and notifications, and email is queued in an encrypted outbox with bounded retries

**Data portability**
- Background export jobs with owner-only downloads
- Versioned import with full validation, a preview, limits and all-or-nothing application

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript 6, Vite 8, Tailwind CSS 4, TanStack Query 5 |
| Backend | Python 3.14, FastAPI, SQLAlchemy 2.1, Alembic, Pydantic Settings, Argon2-CFFI |
| Background work | Celery 5 with a Redis 8 broker, plus a beat scheduler |
| Database | PostgreSQL 18 |
| Email | SMTP through an encrypted outbox; Mailpit in development |
| Proxy | Caddy 2 (same-origin: serves the frontend and proxies `/api`) |
| Testing | pytest, Vitest, React Testing Library, Playwright with axe accessibility checks |
| Quality | Ruff, mypy, ESLint, Prettier, pip-audit, npm audit |
| Delivery | Docker Compose, GitHub Actions |

Exact versions are pinned in `requirements.lock`, `requirements-dev.lock` and `package-lock.json`.

## Architecture

```
Browser ──HTTP──> web (Caddy)
                    ├─ /api/*  → api (FastAPI on uvicorn) ──> PostgreSQL
                    └─ /*      → built frontend (static files)
beat (every 30 s) ──> Redis ──> worker (Celery) ──> PostgreSQL, SMTP
```

- **API:** thin routes over service modules. Every query is scoped to the signed-in account, so another user's IDs return 404.
- **Worker:** generates recurring tasks, delivers reminders and email, builds exports and purges expired Trash. Work is idempotent and safe to retry.
- **Data:** PostgreSQL holds all state, including deduplication keys; Redis only delivers jobs.

Details: [architecture](docs/architecture.md), [data model](docs/data-model.md) and the [architecture decision records](docs/decisions/).

## Factory Pattern

The backend uses factory methods to centralize how it creates accounts and tasks. `AccountFactory` creates accounts for both public registration and administrator-managed account creation. `TaskFactory` creates tasks for the API, imports, and recurring instances so those paths share the same construction rules. Both factories live in [factories.py](src/backend/tasktrack/factories.py).

## Team and contributions

| Team member | Role | Contributions |
|---|---|---|
| Ian Batt (`slotting`) | Person A, repository and documentation | Defined the requirements and architecture, coordinated the Sprint 2 merge into main, and updated the README and verification documentation. |
| Dennis Grodzicki (`dennisgrodzicki`) | Person B, account and security backend | Implemented account and administrator logic, extended rate limiting to signed-in password checks, updated dependencies, and added security regression tests. |
| Elijah Navarro (`elilovescoding`) | Person C, task backend and performance | Contributed the task factory and filtering and batched checklist and tag reads. The Sprint 2 regression reduced those reads from 50 to 2 for a page of 25 tasks. |
| James Lewis (`Sainntx`) | Person D, GUI and integration | Implemented the web interface, improved form validation, and supplied browser regression results and screenshots. |

See the [commit history](https://github.com/MdMinhazChowdhury/Team-2-Fall-2026/commits/main/) and [Sprint 2 handoffs](docs/sprint-2/) for details.

## Screenshots

### Desktop task workflow

![TaskTrack desktop workspace showing task filters and a completed task](docs/evidence/screenshots/chrome-saved-workflow.png)

### Mobile task workspace

[View the TaskTrack workspace at 360 px](docs/evidence/screenshots/chrome-360px.png).

## Repository layout

```
src/backend/tasktrack/   FastAPI app, services, models, worker jobs
src/backend/migrations/  Alembic migrations
src/frontend/            React app: app/, routes/, features/, components/, api/, utilities/
tests/unit/              Database-free unit tests
tests/backend/           PostgreSQL integration, security and migration tests
tests/frontend/          Vitest and React Testing Library tests
tests/e2e/               Playwright browser workflows
tests/performance/       Concurrent workload test (NFR5)
infra/                   Dockerfiles, Caddyfile, operations guide
docs/                    Requirements, architecture, decisions, progress, verification, reviews
compose.yml              Local development stack
```

## Getting started

### Prerequisites

- **Docker route:** Docker with Linux containers and Compose.
- **Native route:** Python 3.14, Node 24.15, and PostgreSQL. Celery does not support native Windows workers, so run Redis and the worker in containers or WSL.

### Run with Docker Compose

1. Copy `.env.example` to `.env`.
2. Set a URL-safe random `POSTGRES_PASSWORD`, and a `TASKTRACK_SESSION_SECRET` of at least 48 random characters.
3. Generate `TASKTRACK_EMAIL_KEY` (after installing the Python dependencies):

   ```bash
   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   ```

4. Keep `TASKTRACK_PUBLIC_ORIGIN=http://localhost:8080` for this development stack.
5. Start everything:

   ```bash
   docker compose up --build
   ```

6. Open http://localhost:8080 and register. Read the verification email in Mailpit at http://localhost:8025.

The migration job runs before the API starts. PostgreSQL and Redis use named volumes. The web app and Mailpit listen on `127.0.0.1` only.

This stack is local HTTP development configuration and has not yet been run end to end in Docker by the team. For production prerequisites, upgrades, rollback and backups, read [infra/OPERATIONS.md](infra/OPERATIONS.md). Never run a destructive migration downgrade against real data.

### Create the first administrator

Register and verify an account, then, with the backend environment configured and `PYTHONPATH=src/backend`:

```bash
python -m tasktrack.admin_cli promote admin@example.com
```

Log out and back in to see the Administration screen.

### Native development

Windows (PowerShell):

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.lock
npm.cmd ci
$env:PYTHONPATH='src/backend'
$env:TASKTRACK_DATABASE_URL='postgresql+psycopg://USER:PASSWORD@localhost:5432/tasktrack'
$env:TASKTRACK_PUBLIC_ORIGIN='http://127.0.0.1:5173'
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m uvicorn tasktrack.main:app --host 127.0.0.1 --port 8000
# In a second terminal:
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```

Linux and macOS (bash):

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.lock
npm ci
export PYTHONPATH=src/backend
export TASKTRACK_DATABASE_URL='postgresql+psycopg://USER:PASSWORD@localhost:5432/tasktrack'
export TASKTRACK_PUBLIC_ORIGIN='http://127.0.0.1:5173'
alembic upgrade head
uvicorn tasktrack.main:app --host 127.0.0.1 --port 8000
# In a second terminal:
npm run dev -- --host 127.0.0.1 --port 5173
```

Open http://127.0.0.1:5173. The Vite dev server proxies `/api` to the API on port 8000. Registration email, scheduling and background exports also need SMTP and a running Redis and Celery worker.

## Configuration

Settings come from environment variables with the `TASKTRACK_` prefix, or from `.env`. See `src/backend/tasktrack/config.py`.

| Variable | Default | Purpose |
|---|---|---|
| `TASKTRACK_ENV` | `development` | `development`, `test` or `production`. Production enables secure cookies and HSTS, hides the API docs, and enforces the checks below. |
| `TASKTRACK_DATABASE_URL` | local PostgreSQL | SQLAlchemy URL (`postgresql+psycopg://...`). |
| `TASKTRACK_REDIS_URL` | `redis://localhost:6379/0` | Celery broker. |
| `TASKTRACK_PUBLIC_ORIGIN` | `http://localhost:5173` | The browser origin; used for CSRF origin checks and email links. Must be `https://` in production. |
| `TASKTRACK_SESSION_SECRET` | development value | Signs CSRF tokens. At least 48 characters, and not the default, in production. |
| `TASKTRACK_EMAIL_KEY` | empty | Fernet key that encrypts queued email. Required in production. |
| `TASKTRACK_SMTP_HOST` / `_PORT` | `localhost` / `1025` | SMTP server (Mailpit in development). |
| `TASKTRACK_SMTP_USER` / `_PASSWORD` / `_TLS` | empty / empty / `false` | SMTP authentication and STARTTLS. |
| `TASKTRACK_EMAIL_FROM` | `tasktrack@localhost` | Sender address. |
| `TASKTRACK_EMAIL_ENABLED` | `true` | Turns email delivery on or off. |
| `TASKTRACK_SESSION_HOURS` | `24` | Session lifetime. |
| `TASKTRACK_RATE_LIMIT` | `20` | Authentication attempts per client per minute. |
| `TASKTRACK_TEST_NOW` | unset | Fixed clock; accepted only when `TASKTRACK_ENV=test`. |

Compose-only settings:

| Variable | Default | Purpose |
|---|---|---|
| `POSTGRES_PASSWORD` | none (required) | Database password; must be URL-safe. |
| `TASKTRACK_COMPOSE_SUBNET` | `172.30.0.0/24` | Compose network range. |
| `TASKTRACK_PROXY_IP` | `172.30.0.10` | The web proxy's fixed address. The API trusts forwarded client addresses only from this IP, which keeps rate limits per client. |

Production startup fails without an HTTPS origin, a strong session secret and an email key.

## Testing and quality checks

Backend tests need a disposable PostgreSQL database in which the test user can create and drop schemas. They never fall back to SQLite.

```powershell
$env:TASKTRACK_TEST_DATABASE_URL='postgresql+psycopg://USER:PASSWORD@localhost:5432/tasktrack_test'
.\.venv\Scripts\pytest.exe tests/unit tests/backend tests/performance --junitxml=test-evidence/backend-results.xml
.\.venv\Scripts\ruff.exe check src/backend tests
.\.venv\Scripts\ruff.exe format --check src/backend tests
.\.venv\Scripts\mypy.exe
npm.cmd run lint
npm.cmd run format:check
npm.cmd run build
npm.cmd test
```

On Linux or macOS, drop the `.\.venv\Scripts\` prefixes and the `.exe`/`.cmd` suffixes. To run only the database-free unit tests, use `pytest --confcutdir=tests/unit tests/unit`.

**Browser tests (Playwright)** need:

- a separate database named `tasktrack_e2e`, upgraded with Alembic
- the API and Vite servers running
- in the API process: `TASKTRACK_E2E_DATABASE_URL`, `TASKTRACK_ENV=test`, `TASKTRACK_TEST_NOW=2026-10-25T12:00:00Z` and a matching `TASKTRACK_PUBLIC_ORIGIN`
- on Linux, `TASKTRACK_PYTHON=python` after activating the virtual environment

```bash
npx playwright install chromium firefox
npm run test:e2e
```

The browser fixtures read verification email and process export jobs directly in their isolated database; they do not exercise a real Redis worker or SMTP.

**Test output** (browser report, screenshots, metrics, performance and JUnit results) is written to the git-ignored `test-evidence/` folder, which you can change with `TASKTRACK_EVIDENCE_DIR`. Running the tests never edits tracked files. `docs/evidence/` is a committed record that is only updated on purpose.

## Continuous integration

`.github/workflows/ci.yml` ("Verify TaskTrack") runs on every push and pull request:

- Ruff, mypy, ESLint, Prettier and the TypeScript build
- frontend tests, and the unit, backend and performance suites against PostgreSQL 18.6
- `pip-audit` and `npm audit`
- Playwright workflows in Chrome, Chromium and Firefox

Each run uploads its output as the `verification-evidence` artifact.

On pull requests, a `dependency-review` job also runs. It needs the repository's dependency graph enabled (Settings → Code security and analysis, admin only), and fails until it is.

## Security

- Passwords: Argon2id. Sessions: random secrets in `HttpOnly`, `SameSite=Lax` cookies, stored only as hashes and revoked on password change, reset and account disable.
- CSRF: an Origin check plus a signed double-submit token on every state-changing request.
- Email links: single use, expire after one hour, and are kept out of logs and `Referer` headers.
- Account isolation on every route, bounded inputs, a 2 MiB request limit, generic error responses, and security headers on every response.
- Per-client rate limiting on authentication and password-checking routes.

Read the [security plan](docs/security.md) and the [Sprint 2 security audit](docs/reviews/security-audit-2026-11-29.md). Report vulnerabilities privately to the maintainers rather than in a public issue.

## Behavior and limits

- Lists must be empty, including Trash, before they can be deleted.
- Due dates are optional and may be in the past. Priority defaults to Medium.
- Reminders without an explicit offset use the account timezone. Nonexistent daylight-saving times are rejected, and ambiguous times need an explicit offset.
- Recurrence keeps its configured timezone and original monthly day, clamping to month end when needed. Generated tasks start as To Do.
- Email is delivered at least once. In-app reminders and recurring occurrences are deduplicated by database keys.
- Exports contain active lists, tasks, checklists and tags. They exclude schedules, reminders, activity and Trash.
- Import and export limits: 2 MiB, 100 lists, 500 tags and 5,000 tasks. Export jobs expire after one hour. Import previews expire after 15 minutes and are applied atomically. Matching tag names are reused, and imported lists and tasks are new records.
- The read-only `/api/export` endpoint remains for integration compatibility; the UI uses background export jobs.

## Project status

Implemented and verified in CI: all functional requirements FR1 to FR20, with the evidence in [verification](docs/verification.md).

Still required before a production release (tracked in [progress](docs/progress.md) and the [change list](docs/reviews/change-list.md)):

- an end-to-end Docker Compose run, including Redis and Celery transport and restarts
- production HTTPS (Caddy site, published ports 80 and 443, persistent certificate storage)
- pinning GitHub Actions and container images to digests
- live SMTP delivery, staging deployment, alerts, and backup and restore rehearsal
- the five-volunteer usability study (O2) and second-developer setup sign-off (O5)

## Documentation

| Document | Contents |
|---|---|
| [Requirements](docs/requirements.md) | FR1 to FR20, NFR1 to NFR15, objectives O1 to O5 |
| [Architecture](docs/architecture.md) | Containers, module boundaries, sessions, concurrency, scheduling |
| [Data model](docs/data-model.md) | Tables, constraints, retention and migrations |
| [Decisions](docs/decisions/) | ADR-0001 modular monolith, ADR-0002 durable jobs, ADR-0003 server-managed sessions |
| [Security](docs/security.md) | Threats and controls |
| [Implementation plan](docs/implementation-plan.md), [Backlog](docs/backlog.md), [Traceability](docs/traceability.md) | Phases, work items and requirement mapping |
| [Progress](docs/progress.md) | What is done and what remains |
| [Verification](docs/verification.md) | Test results and requirement evidence |
| [Operations](infra/OPERATIONS.md) | Startup, production prerequisites, upgrades and backups |
| [Security audit](docs/reviews/security-audit-2026-11-29.md), [Change list](docs/reviews/change-list.md) | Sprint 2 review and fix tracking |
| [Sprint 2 handoffs](docs/sprint-2/) and team notes ([Person B](docs/person-b/ALIGNMENT.md), [Person C](docs/person-c/ALIGNMENT.md), [Person D](docs/person-d/REPORT.md)) | Per-role records |

## Contributing

- Branch from the current sprint branch, open a pull request into it, and merge sprint branches into `main` with a merge commit, so authorship and history are kept.
- Keep CI green. Add or update tests with every behavior change, and never skip or disable a test to get a passing run.
- Issues are tracked in GitHub Issues. The triage label scheme, including commands to create the labels, is in [docs/agents/triage-labels.md](docs/agents/triage-labels.md).
- New architecture decisions go in `docs/decisions/` as `ADR-NNNN-<slug>.md`.
- `CLAUDE.md` and `docs/agents/` configure the AI agent skills some team members use; see [AI assistance](#ai-assistance).

## Submission snapshots

`Person-D-Submission/`, `Person-D-Submission.zip` and `Person-D-Sprint-2-Submission/` are assignment evidence, kept exactly as handed in.

`Person-D-Sprint-2-Submission/TaskTrack/` is a frozen copy of the project from before the Sprint 1 account work. It lacks disabled-account checks, the administrator role, Sprint 2 rate limiting and later security fixes, so don't run or deploy it, even though its own README describes it as the updated source. The live application is in `src/`, and the root `compose.yml` runs it.

## AI assistance

We used Claude Code, Anthropic's AI coding assistant, for the Sprint 2 security review:

- running the security audit, the code review and an AgentShield scan of the agent configuration
- drafting the resulting fixes, tests and documentation updates, including this README

Every change was reviewed, tested and committed by team members. The audit and the full list of changes are in [docs/reviews](docs/reviews/), and `CLAUDE.md` and `docs/agents/` hold the agent configuration.

## License

No license has been chosen yet, so the code is not licensed for reuse. Add a `LICENSE` file if the team decides to publish it under one.
