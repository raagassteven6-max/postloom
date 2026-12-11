# Database Design — Foundation (v0.2)

Foundation scope only; domain tables arrive in their milestone migrations.

## Conventions
- UUID primary keys; UTC `timestamptz` timestamps.
- Every application table enables RLS and defines policies in its migration.
- Browser privileges are explicitly limited; privileged writes run in trusted Edge Functions.
- Default table and sequence privileges for objects created by the `postgres` migration role in `public` are revoked for `anon`, `authenticated`, and `service_role`; future sequence usage is granted to `service_role` for server-generated identity values. Function execution defaults are revoked from `PUBLIC`, `anon`, `authenticated`, and `service_role`. Every domain migration must grant only its required access explicitly.
- Trusted `service_role` privileges are granted per foundation table; append-only event and audit tables receive INSERT and SELECT only.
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
| `integration_configs` | Non-secret provider metadata | Browser may read approved metadata columns only; `config` is server-only and must not contain credentials. |

## Integration configuration access

The browser is granted column-level SELECT access to `id`, `provider`, `display_name`, `status`, `last_validated_at`, `created_at`, and `updated_at` only. It cannot read the `config` JSONB column. Frontend queries must explicitly select the permitted columns rather than use `select(*)`. Trusted Edge Functions may read and write configuration through the service role. Credentials belong in Edge Function secrets or appropriately encrypted server-side storage, never in browser-readable metadata.

## Lifecycle
`pending → running → succeeded | failed | needs_attention | cancelled`

External side effects require idempotency. Resume from durable checkpoints. Ambiguous outcomes enter `needs_attention`; never blindly retry a possibly completed external action.

## Retention
- `job_events.job_id` uses `ON DELETE RESTRICT`, preventing a job delete from cascading through its history.
- Audit rows use owner-scoped retention and restrict owner deletion while audit history remains.
- Notifications and integration metadata may cascade with owner deletion.
- Application code must not update or delete append-only event history.
