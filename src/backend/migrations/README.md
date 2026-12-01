# Database migrations

Versioned Alembic migrations cover the initial account/task schema, recurrence timezone, durable export jobs, and account roles and active status. From the root run `alembic upgrade head` with the correct database URL. Migration downgrade is destructive and is tested only in disposable schemas. Follow `infra/OPERATIONS.md` before touching real data.
