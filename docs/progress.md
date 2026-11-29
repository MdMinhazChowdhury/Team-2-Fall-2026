# TaskTrack implementation progress

Status date: November 29, 2026 (UTC). Sprint 1 status first recorded October 26, 2026.

The previously planning-only repository now contains a web implementation under the approved source/test boundaries. Existing Git history and requirements were retained. The Java desktop source was not copied into this web repository; its relevant account and task behaviors were adapted to the web architecture.

## Implemented

Authentication/session/security APIs and UI; account factory, constrained roles, active-state enforcement, administrator account-management API and UI; private lists/tasks/checklists; Trash/restoration; concurrency versions; dashboard/filter/search/sort/pagination; calendar; tags/bulk operations; activity and completion-event reporting; timezone/preferences/session/account settings; durable recurrence/reminder functions and Celery configuration; encrypted mail outbox; background export jobs; validated preview/transactional import; versioned Alembic migrations; dependency locks; Compose/Caddy/Dockerfiles and CI configuration.

## Local verification

See `verification.md` and `evidence/` for exact test outputs. The recorded local runs cover real PostgreSQL, frontend controls, Chromium browser workflows, responsive widths 360/768/1920, automated accessibility, migrations, concurrency, transaction rollback, account isolation, DST/date behavior, retry/deduplication and a documented ten-account workload. No SQLite substitute was used.

## Incomplete release evidence

- The supplied Sprint 1 logic-developer rubric is mapped in `person-c/ALIGNMENT.md`. Communication evidence and report submission still require the students' original records; code/tests alone do not establish full assignment compliance.
- Firefox failed to finish launching on the original local host. It has since passed in CI: the GitHub Actions "Verify TaskTrack" workflow runs the Playwright suite in Chrome, Chromium and Firefox, and passed on the final Sprint 2 commit (`5d300cf`) and on every `chore/agent-audit` push reviewed on November 29, 2026.
- Docker was unavailable; Compose, Redis broker/worker transport, worker process restart behavior and real SMTP delivery need Linux/container verification. Local tests execute the actual worker functions directly against committed PostgreSQL data. CI does not start the Compose stack either.
- No deployment was performed.
- Production HTTPS, operational alerts, independent backups/restore, staging upgrade/rollback and hosting/provider setup need real environment evidence.
- Five-volunteer usability results and second-developer setup/signoff are absent and must not be invented.

## Next release steps

Run the Compose stack on a supported container host, configure and verify SMTP, execute worker/broker restart tests, review production image/action pins and secrets, perform deployment and restore rehearsals, finish the submission's communication attachments, and complete O2/O5 with actual volunteers/reviewer. These requirements remain traceable; none has been silently removed or marked complete.

## Person C task-core alignment

The current local update adapts task creation and filtering to the existing Python backend. It adds a reusable TaskFactory and TaskFilter, wires task creation/imports/recurrence through the factory, and adds isolated unit tests plus PostgreSQL regression tests. It does not import the separate Java account/database implementation or claim ownership of the pre-existing web application. See `person-c/ALIGNMENT.md` and its evidence directory for this update's results.

## Person B account-core alignment

The current local update ports the supplied account factory and administrator behavior into the existing Python/React architecture. It adds role and active-state persistence, administrator-only account metadata operations, session revocation, protective business rules, an Administration screen, a first-admin promotion command, and focused unit/PostgreSQL tests. It intentionally excludes the incompatible Java/SQLite runtime and insecure SHA-256 password storage. See `person-b/ALIGNMENT.md`.

## Sprint 2 (November 14 to 15, 2026)

- **Task reads:** task lists and exports load checklist items and tags with two batched queries per page instead of two per task (`services.details_many`), with a regression test.
- **Security:** password change and account deletion share the authentication rate limit, vulnerable `dnspython` and `opentelemetry-api` versions were upgraded, and new account and security tests were added. See `sprint-2/person-b-handoff.md`.
- **Task core handoff:** see `sprint-2/person-c-handoff.md`.
- **Validation:** form fields reject whitespace-only names, browser tests wait for validation dialogs to close in every browser, and Person D's Sprint 2 evidence was added under `Person-D-Sprint-2-Submission/`.

## Sprint 2 review fixes (November 29, 2026)

A security audit and review of Sprint 2 (`reviews/security-audit-2026-11-29.md`) produced a change list (`reviews/change-list.md`) that tracks each item's status. Fixed so far:

- An unverified account registered by someone else can no longer be verified with that person's password.
- The last active administrator can no longer be removed, including by deleting their own account or by two concurrent removals.
- Authentication rate limits now apply per client behind the web proxy, instead of one limit shared by every user.
- Development tooling no longer has known vulnerabilities (`npm audit`: 0).
- The agent configuration, this progress record, the architecture and data-model docs and the ADR statuses were brought up to date.
