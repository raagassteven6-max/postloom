# Database Design — Foundation (v0.1)

Scope: Phase 0 operational infrastructure only. Domain tables
(facebook_pages, content_items, publications, analytics, …) land in
their milestone migrations per blueprint §15; nothing is pre-created.

## Conventions

- Application-owned records use `uuid` PKs (`gen_random_uuid()`).
- All timestamps are `timestamptz`, stored and treated as UTC.
- Migrations: `YYYYMMDDHHMMSS_description.sql`, applied only via the migration mechanism.
- Every table: RLS enabled + policy in the same migration.
- Explicit FK `on delete` behavior; no destructive cascades across history.
- Flexible content lives in `jsonb` — but relationships stay relational.
- Append-only history tables (`job_events`, `audit_events`) are never updated or deleted by application code.

## Foundation tables

| Table | Purpose | Key notes |
|---|---|---|
| `jobs` | Authoritative background-job record | `job_type`, `status`, `correlation_id`, `checkpoint`, `idempotency_key` UNIQUE, `attempt_count`/`max_attempts`, `started_at`/`finished_at`. Queue messages are NOT the job record. |
| `job_events` | Append-only per-job event history | FK → `jobs` cascade; service-role writes, owner reads (via jobs join). |
| `audit_events` | Application-wide audit trail | `actor`, `action`, `entity_type/id`, `severity`; service-role writes only. |
| `notifications` | In-app notifications | `severity` ∈ info/warning/error/critical; partial index on unread. |
| `integration_configs` | Non-secret integration metadata/health | UNIQUE(owner, provider). **Secrets prohibited in this table** — Edge Function secrets only. |

## Job lifecycle contract (shared by all domains)

`pending → running → succeeded | failed | needs_attention | cancelled`

- External side effects must check `idempotency_key` before executing.
- `checkpoint` holds the last durable step; retries resume from it.
- Transient failures may auto-retry while `attempt_count < max_attempts` with backoff.
- Ambiguous external outcomes (e.g., Meta accepted but no confirmation) → `needs_attention`, never blind retry.
- Domain tables (import_jobs, publication_attempts, …) reference `jobs.id` when added.
