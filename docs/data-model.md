# TaskTrack Data Model

This describes the schema as implemented in `src/backend/tasktrack/models.py` and the Alembic migrations in `src/backend/migrations/versions/`. Table names are given in parentheses.

## Modeling conventions

- Primary keys are UUIDs, except `task_tags` (composite key) and `rate_buckets` (keyed by a signed client address).
- Account-owned rows carry `account_id`. Child rows (tasks, checklist items, task tags, recurrences, reminders) use composite foreign keys such as `(task_id, account_id)` so a child can never belong to a different account than its parent.
- Event timestamps are timezone-aware UTC values. Calendar-only dates (due dates, recurrence dates) use a date type.
- Lists and tasks carry a `version` integer for optimistic concurrency; stale updates return 409.
- Secrets (sessions, email tokens) are stored only as SHA-256 hashes. Queued email is encrypted.
- Deleting an account cascades to every row it owns.

## Accounts and authentication

### Account (`accounts`)

Fields: id, email, password_hash, role, active, verified_at, timezone, email_reminders, created_at.

Constraints: email unique (stored case-folded); role is `USER` or `ADMIN`; inactive or unverified accounts cannot authenticate; disabling an account revokes its sessions; at least one active administrator must remain.

### Session (`sessions`)

Fields: id, account_id, secret_hash, expires_at, created_at, user_agent.

Constraints: secret_hash unique. Revoking a session deletes its row; expired rows are deleted by the worker.

### Token (`tokens`)

One table for email verification and password-reset links.

Fields: id, account_id, secret_hash, purpose (`verify` or `reset`), expires_at, consumed_at.

Constraints: secret_hash unique; single use (consumed under a row lock); expires after one hour; a password reset deletes all of the account's tokens and sessions. Expired rows are deleted by the worker.

### RateBucket (`rate_buckets`)

Fields: key (HMAC of the client address), window (minute number), count.

Used to rate-limit authentication and password-checking requests per client per minute. Old windows are deleted by the worker.

## Tasks

### TaskList (`lists`)

Fields: id, account_id, name, version, created_at.

Constraints: name 1 to 100 characters after trimming; a list can be deleted only when it has no tasks, including tasks in Trash.

### Task (`tasks`)

Fields: id, account_id, list_id, title, description, due_date, priority, status, version, created_at, updated_at, completed_at, deleted_at, purge_after, recurrence_id, occurrence.

Constraints: title 1 to 200 characters after trimming; status `TODO`, `IN_PROGRESS` or `COMPLETED`; priority `LOW`, `MEDIUM` (default) or `HIGH`; the list must belong to the same account; `(recurrence_id, occurrence)` unique, so each recurring occurrence is created once.

Trash: deleting a task sets `deleted_at` and `purge_after` (30 days later). Normal queries exclude deleted tasks, restore clears both fields, and the worker permanently deletes tasks past `purge_after`.

### ChecklistItem (`checklist_items`)

Fields: id, account_id, task_id, text, position, completed.

Constraints: belongs to a task in the same account; ordered by position.

### Tag (`tags`) and TaskTag (`task_tags`)

Tag fields: id, account_id, name, normalized_name.

TaskTag fields: task_id, tag_id, account_id.

Constraints: normalized tag name unique per account; `(task_id, tag_id)` is the primary key, so a tag is assigned once; the task and tag must share the account.

### Activity (`activity`)

Fields: id, account_id, task_id, event, fields, occurred_at.

Append-only events written by the services (created, edited, completed, reopened, trashed, restored, purged and so on). `fields` lists changed field names, not their values. `task_id` has no foreign key, so history survives permanent deletion.

## Scheduling and notifications

### Recurrence (`recurrences`)

Fields: id, account_id, task_id, frequency, timezone, interval, anchor, next_date, end_date, active.

Constraints: one rule per source task; frequency `daily`, `weekly` or `monthly`. The worker generates task instances up to the current date in the rule's timezone, using the task's `(recurrence_id, occurrence)` key for idempotency.

### Reminder (`reminders`)

Fields: id, account_id, task_id, scheduled_at, email, delivered_at.

The worker delivers due reminders once, skipping deleted or completed tasks. Email reminders also require the account's opt-in and a verified email address.

### Notification (`notifications`)

Fields: id, account_id, delivery_key, task_id, title, read_at, created_at.

Constraints: delivery_key unique (`reminder:<reminder id>`), so each reminder produces at most one in-app notification.

### Outbox (`outbox`)

Fields: id, delivery_key, account_id, encrypted_payload, status, attempts, next_attempt_at, error_code.

Queued email, encrypted with Fernet. delivery_key is unique and becomes the Message-ID. The worker retries with backoff, marks the message failed after five attempts, and clears the payload once delivered.

## Data portability

### ImportBatch (`import_batches`)

Fields: id, account_id, payload, expires_at, applied_at.

A validated import preview. It expires after 15 minutes, is applied once in a single transaction, and its payload is cleared when applied.

### ExportJob (`export_jobs`)

Fields: id, account_id, status, payload, error_code, expires_at.

A background export, generated by the worker from an account-scoped snapshot and downloadable by its owner until it expires after one hour.

## Relationships

- An account owns its sessions, tokens, lists, tasks, tags, activity, notifications, outbox mail, import batches and export jobs.
- A list contains tasks; a task contains checklist items, tag links, reminders and at most one recurrence rule.
- Tasks and tags are many-to-many through `task_tags`.
- A recurrence rule generates task instances; a reminder produces at most one notification.

## Migration history

1. `6fca594817ed`: initial account and task schema.
2. `85b5da7633bd`: recurrence timezone.
3. `903718b26e7a`: export jobs.
4. `b6d4474d05ab`: account roles and active status.
