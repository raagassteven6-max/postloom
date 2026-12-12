# Database design (Phase 0 foundation)

Migrations live in `supabase/migrations/` and are the **only** way structure changes. Name format:
`YYYYMMDDHHMMSS_short_description.sql` (UTC time), applied in filename order.

## Conventions (every future migration must follow)
| Topic | Rule |
|---|---|
| Entity IDs | `uuid primary key default gen_random_uuid()` (application-owned) |
| Log/event tables | `bigint generated always as identity` primary key (natural ordering) |
| Timestamps | `timestamptz`, stored as UTC. `created_at`/`updated_at` default `now()`. UI converts to Asia/Manila for display only |
| `updated_at` | Maintained by trigger `private.set_updated_at()` - never by app code |
| Foreign keys | `ON DELETE RESTRICT` unless a migration documents why not. No cascades into history |
| Indexes | Every foreign-key column is indexed; partial indexes where the column is mostly NULL |
| Enums | `text` + `CHECK (... in (...))` (easier to evolve than Postgres enums) |
| RLS | Enabled on every `public` table; `anon` gets nothing; policies check `private.is_app_owner()` |
| Writes | Browser (`authenticated`) is read-only by default; backend writes use `service_role` from Edge Functions |
| Helpers | Internal functions live in schema `private`, which the Data API does not expose |

`supabase/tests/10_database_tests.sql` enforces several of these automatically (RLS on, no anon access,
`timestamptz`, no cascading FKs), so a future migration that breaks a convention fails the tests.

## Tables created in Phase 0
| Table | Purpose |
|---|---|
| `app_owner` | Exactly one row: the owner's auth user id. Singleton enforced by a boolean primary key forced to true |
| `jobs` | **Authoritative** background-job record: type, domain, correlation id, idempotency key, status, attempts, step, checkpoint, payload, last error, retry time, timestamps, generic related-entity pointer |
| `job_events` | Append-only job history. Written automatically by trigger on create and every status change |
| `audit_events` | Append-only record of significant actions (actor, entity, correlation id, optional job) |
| `notifications` | In-app alerts, severity `info/warning/error/critical`, optional dedupe key, `read_at` |

## Why the design looks like this
- **Owner lock.** *Because* "Disable sign-ups" is a dashboard toggle that can be flipped by mistake, *therefore* every policy checks "is this the owner?" not just "is someone logged in?". A stranger who somehow created an account sees zero rows.
- **`jobs` vs queue.** *Because* queue messages can be delivered twice or lost, *therefore* the message carries only a job id, and the worker re-reads the job row. State lives in Postgres.
- **Related entity is not a foreign key.** One job table points at many kinds of things (pages, content, publications), so `(related_entity_type, related_entity_id)` is a soft pointer. Domain tables added later will hold real foreign keys to `jobs.id`.
- **Append-only history.** *Because* audit value comes from being unforgeable, update/delete/truncate on `job_events` and `audit_events` raise an error, even for `service_role`.
- **Job state machine (enforced by trigger).** Only these moves are allowed; anything else is rejected:

  | From | May move to |
  |---|---|
  | pending | queued, running, cancelled, failed, needs_attention |
  | queued | running, cancelled, failed, needs_attention |
  | running | succeeded, failed, retry_scheduled, needs_attention, cancelled |
  | retry_scheduled | queued, running, cancelled, failed, needs_attention |
  | failed | queued, retry_scheduled, cancelled (manual retry) |
  | needs_attention | queued, running, retry_scheduled, succeeded, failed, cancelled (e.g. reconciliation found the work was done) |
  | succeeded, cancelled | **nothing - the row is frozen** |

  New jobs start `pending` or `queued`. Entering `running` must raise `attempt_count`. `attempt_count` never decreases and cannot exceed `max_attempts`. `started_at`/`finished_at` are set by the trigger, and `finished_at` is cleared when a failed job is reopened. `id`, `job_type`, `domain`, `correlation_id`, `idempotency_key`, `created_at` and the related-entity pointer are immutable. `retry_scheduled` requires `next_retry_at`.
- **Least privilege for the backend.** Supabase grants every API role ALL on new tables by default, so each migration first REVOKEs from `anon`, `authenticated` and `service_role`, then grants back only what is needed: `service_role` may select/insert/update `jobs`, and only select/insert `job_events` and `audit_events` (no delete, truncate or triggers). Event `created_at` is forced to `now()`, so history cannot be back-dated.

## Redaction (migration 0002)
Two layers: application code (`supabase/functions/_shared/redact.ts`) and the database (triggers).
- Log-like fields (`audit_events.message/details`, `job_events.message/details`, `jobs.last_error`, `notifications.title/body`) -> secrets are **replaced** with `[REDACTED]`.
- Operational state (`jobs.payload`, `jobs.checkpoint`) -> a secret-looking value is **rejected** with an error (silently editing a checkpoint would corrupt resumption).
- Key names are normalised (case, `-`, `_` removed) before matching, so `accessToken`, `x-api-key` and `access_token` are equivalent; counters like `prompt_tokens` and `max_tokens` are exempt. Free text also scrubs `user:pass@` URLs, `access_token=...` query values, Basic/Bearer headers and GitHub tokens.
- Patterns are heuristics. TypeScript patterns (`secret-patterns.ts`) and SQL patterns must be kept in sync by hand; both are tested against the same sample secrets. **A secret with an unfamiliar shape will not be caught** - keep secrets out of logs by design, not by regex.

## Decisions deferred (not made in Phase 0)
- **OAuth token storage** (Meta page tokens, Google refresh tokens): encryption approach (Supabase Vault vs app-level encryption with `TOKEN_ENCRYPTION_KEY`) is decided in Milestone 2 once the real token shapes and lifetimes are observed.
- **`pgmq` / `pg_cron` setup** and queue names: added only after the prototype proves them on a real Supabase project.
- All Page, content, import, AI, publishing, analytics tables from blueprint section 15.

## Planned inventory
See blueprint section 15 for the full list; none beyond the five tables above exist yet.
