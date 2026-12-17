# Database design — reconciled foundation

**Scope:** private, single-owner prototype. Schema changes are delivered only through ordered files in `supabase/migrations/`. This document describes committed migration design, not evidence of hosted deployment.

## Migration order

| Migration | Responsibility |
|---|---|
| `20261212000001_foundation.sql` | Operational jobs, job events, owner-scoped audit events, notifications and non-secret integration metadata |
| `20261218000001_initial_listings.sql` | Singleton owner lock, listings, source posts, media references, private owner helper and RLS |
| `20261218000002_tighten_source_media_urls.sql` | HTTP(S)-only constraints for external source/media URLs |
| `20261218000003_owner_check_rpc.sql` | Minimal authenticated owner-status RPC for the protected application shell |

## Security contract

- Every public application table enables RLS.
- Browser access is explicitly granted, never assumed from defaults.
- `app_owner` is the singleton authorization lock for listing/source/media tables; the browser cannot read or mutate it.
- Listing/source/media RLS requires both the authenticated UID and the singleton owner predicate.
- The public `is_current_app_owner()` RPC returns only a boolean for the current authenticated UID; it does not expose owner rows or identifiers.
- Operational records are owner-scoped. Browser roles are read-only except a notification's `read_at` field.
- Trusted Edge Functions use the service role; service-role operations must set `owner_id` explicitly because `auth.uid()` is null for service-role requests.
- Audit and job-event history is append-only at the grant layer. Job deletion is restricted while events exist.
- The browser may read approved integration metadata columns, never the `config` JSONB field. Provider credentials belong in Edge Function secrets.
- Composite foreign keys carry `owner_id` to prevent cross-owner relationships.
- External content/media rights remain unknown until explicitly verified. Public visibility is not permission.

## Operational foundation

`jobs` is the authoritative record of asynchronous work; a queue message, if introduced later, is only a delivery mechanism. Do not add pgmq or pg_cron until an actual background workload requires it. Idempotency and reconciliation are mandatory before external side effects.

## Domain foundation

A canonical `listings` row represents the property, not a particular social post. A listing may have multiple `source_posts` and `media_assets`. Drafts, connected Pages, publications, analytics, inquiries and AI memory are deliberately deferred.

## Deployment and verification

The hosted migration history has previously been observed to contain the two 2026-12-18 domain migration versions, but their provenance is unknown. Do not assume the 2026-12-12 foundation migration or owner-check RPC is deployed. Reconcile the live migration ledger with this exact repository chain before any hosted push.

The structural SQL checks in `supabase/tests/` are not a substitute for an automated local database runner. Before deployment, run the full ordered migration chain and verify owner/stranger isolation, cross-owner foreign keys, anon grants, notification column-level update, service-role operations and append-only event behavior in a disposable local Supabase environment.
