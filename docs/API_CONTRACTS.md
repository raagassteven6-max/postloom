# API contracts

## Exists today
| Name | Kind | Caller | Contract |
|---|---|---|---|
| `current_user_is_owner()` | Postgres RPC | Signed-in browser | Returns `boolean`: true only if the caller's auth uid equals `app_owner.user_id`. `anon` cannot call it. Used by the frontend route guard. Fails closed (any error = app stays locked) |
| Table reads | PostgREST | Owner only (via RLS) | `jobs`, `job_events`, `audit_events`, `notifications` are SELECT-able by the owner. The owner may update only `notifications.read_at` |

No Edge Functions are deployed yet.

## Proposed conventions for Edge Functions (not yet implemented - adopt when the first function is written)
These are engineering proposals, not external API behavior.
1. **Auth:** every function verifies the caller's JWT and then checks `private.is_app_owner()` (or runs as `service_role` only for scheduled/queue-triggered work). Secrets come from `Deno.env`, never from the request.
2. **Correlation:** accept/return an `x-correlation-id` header; store it on the job.
3. **Idempotency:** operations with external side effects take an idempotency key, stored as `jobs.idempotency_key`; a repeated request returns the existing job instead of creating another.
4. **Errors:** JSON `{ "error": { "code": "...", "message": "..." } }` with messages passed through `redactText` first; never return raw upstream error bodies.
5. **Time budget:** work that can exceed the Edge Function limits is split into queue-driven steps with checkpoints (see INTEGRATION_CONSTRAINTS.md).
