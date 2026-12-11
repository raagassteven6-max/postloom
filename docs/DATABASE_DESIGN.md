# Database Design — Foundation (v0.2)

Foundation scope only; domain tables arrive in their milestone migrations.

## Conventions
- UUID primary keys; UTC `timestamptz` timestamps.
- Every application table enables RLS and defines policies in its migration.
- Browser privileges are explicitly limited; privileged writes run in trusted Edge Functions.
- Service-role inserts must supply `owner_id` explicitly because `auth.uid()` is null for service-role-only requests.
- History tables are append-only and are not silently erased by parent deletion.
- JSONB is for flexible metadata, not relational references.

## Foundation tables
| Table | Purpose | Access contract |
|---|---|---|
| `jobs` | Authoritative job registry | Owner-readable; server-written only. |
| `job_events` | Per-job event history | Owner-readable through parent job; server-written only; parent deletion restricted. |
| `audit_events` | Application audit trail | Explicit owner-scoped read; server-written only; retained with owner. |
| `notifications` | In-app notifications | Owner-readable; browser may update only `read_at`; server-created. |
| `integration_configs` | Non-secret provider metadata | Owner-readable; server-written only. No credentials. |

## Lifecycle
`pending → running → succeeded | failed | needs_attention | cancelled`

External side effects require idempotency. Resume from durable checkpoints. Ambiguous outcomes enter `needs_attention`; never blindly retry a possibly completed external action.

## Retention
- `job_events.job_id` uses `ON DELETE RESTRICT`, preventing a job delete from cascading through its history.
- Audit rows use owner-scoped retention and restrict owner deletion while audit history remains.
- Notifications and integration metadata may cascade with owner deletion.
- Application code must not update or delete append-only event history.
