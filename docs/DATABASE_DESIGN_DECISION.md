# Postloom database architecture decision

**Decision date:** 2026-12-18  
**Status:** Initial implementation proposal; not deployed  
**Scope:** Private, single-owner, Facebook-first property-listing prototype

## Decision

Use the existing Supabase PostgreSQL project as the sole structured system of record. Keep the first database increment to four tables: a singleton `app_owner` lock, canonical `listings`, `source_posts`, and `media_assets`. Use private-schema helper functions, explicit grants, and owner-only RLS. Keep the migration versioned in `supabase/migrations/`.

Do not add a queue, AI/agent memory, vector search, multi-tenant organization model, publication scheduler, analytics warehouse, or inquiry/CRM tables in this first increment.

## Why this is the practical first increment

The immediate operator workflow is intake and organization: take a property listing from one or more source posts, preserve provenance, retain or reference the media, and verify the property facts. A canonical listing must not be confused with any one social post. Duplicate candidates should be reviewed by a person; a title, price, or address is not a safe unique key.

The sister's content may be original or supplied by a seller/owner/another post. Therefore the schema records origin and permission state without assuming that a publicly visible post or image is reusable. Unknown rights remain explicitly unknown.

The first migration does not create Storage buckets. It records either a future private Storage path or an external media URL. Storage policies and actual upload behavior should be introduced with the upload workflow, not provisioned speculatively.

## Comparison with available prior blueprint material

The full authoritative **Blueprint v1** is not in this repository or the accessible Library search results. `docs/MASTER_BLUEPRINT.md` explicitly says it is a pointer and that the Claude.ai Project copy is authoritative. A complete line-by-line comparison is therefore not possible in this run.

The following comparison is grounded in the repository's derived documents, the Phase 0 implementation report, root SQL, and the newer database proposal:

| Area | Earlier repository-derived direction | Practical first implementation |
|---|---|---|
| Ownership | Single-owner `app_owner` lock and owner checks | Retain singleton lock; no tenant/organization abstraction |
| Database foundation | Shared jobs, job events, audit, notifications and integration metadata described as Phase 0 foundation | Do not recreate those systems in this domain migration; reconcile the actual migration history first |
| Listing intake | Listings and sources are later domain milestones | Implement canonical listing + source provenance now |
| Media | Media inventory and external integrations planned | Store references and rights metadata first; add private Storage upload when UI exists |
| Content and publishing | Drafts, Page connections, publishing, scheduling, idempotency | Defer until intake works and provider capability/credential path is verified |
| Analytics | Timestamped performance observations | Defer until posts exist and real provider metrics are accessible |
| Inquiries | Buyer/contact workflow | Defer because it introduces personal-data handling and retention requirements |
| Automation | Durable jobs/queue and retries | Keep the existing documented foundation as a later reconciled dependency; do not introduce pgmq/pg_cron before a real asynchronous workload exists |
| AI | Content generation/integrations | Start with human-entered facts and copy; AI must never invent or alter verified property facts |

This direction is consistent with the roadmap's staged rollout and the blueprint-derived docs' repeated warnings against speculative integrations. It is not a claim that the inaccessible Blueprint v1 contains exactly these words or table decisions.

## Repository findings that must be reconciled

The current Git tree has material inconsistencies:

1. `docs/README.md` is not present; root `README.md` describes `supabase/migrations/` and `supabase/tests/`, but the current tree has no such directories.
2. A foundation SQL file exists at repository root (`20261212000001_foundation.sql`), not in the documented migration directory. It creates jobs, job events, audit events, notifications and integration metadata, but it does not create the `app_owner` table or the private helper functions described by `docs/DATABASE_DESIGN.md`.
3. `docs/IMPLEMENTATION_REPORT.md` says four migrations and database tests exist and passed locally, but those migration/test files are absent from the current Git tree.
4. The root SQL grants/policies differ from the later documented private-schema owner-lock design. Do not assume it is the production baseline.
5. Frontend environment naming is inconsistent: `env.ts` reads `VITE_SUPABASE_ANON_KEY`, while `.env.example` and operations docs refer to `VITE_SUPABASE_PUBLISHABLE_KEY`. This is separate from the database migration and must be fixed before a working deploy.

The hosted project was checked more than once during this work. The first read-only inspection returned zero public tables and zero migrations. A later read-only inspection returned `app_owner`, `listings`, `source_posts`, and `media_assets`, plus migration history version `20261218000001` (`initial_listings`). The deployed constraints match the original baseline migration (non-empty source/media URLs), not the stricter URL constraints subsequently drafted in the repository. The project contains zero rows in all four tables and `app_owner` has no owner row. RLS is enabled on the three domain tables, each has its authenticated owner policy, anon has no SELECT grant, and authenticated has SELECT privilege subject to RLS. This run did not call a migration-apply or other DDL action; the appearance of the hosted migration between inspections is unexplained and its operator/provenance is unknown. The initial migration file has therefore been restored to its original baseline contents, and stricter URL validation is isolated in migration `20261218000002_tighten_source_media_urls.sql`, which is committed but not applied.

## Deliberate omissions

- `content_drafts`, draft versions and asset joins: add when content preparation UI is ready.
- `connected_pages` and `published_posts`: add only after the actual Facebook publishing adapter and secret handling are verified.
- `performance_snapshots`: add when real publication IDs and metric fields are known.
- `inquiries`: later, after privacy, consent, access, and retention decisions.
- `jobs`, queue, cron: reconcile the foundation migration and add only when background work is implemented.
- Storage bucket/policies: add alongside an actual upload workflow and explicit file-size/type policy.

## Migration and security notes

- Migration `20261218000001_initial_listings` is recorded in the hosted project, but this run did not apply it and cannot establish who did. Migration `20261218000002_tighten_source_media_urls.sql` is a repository artifact only and has not been applied.
- `app_owner` is deliberately not granted to browser roles. A trusted project administrator must insert the singleton row after creating the owner Auth user.
- Domain tables grant CRUD only to `authenticated`; RLS requires both the matching JWT user ID and the singleton owner lock.
- Composite foreign keys include `owner_id`, preventing a row owned by one account from referencing another account's listing/source.
- The migration creates no public Storage bucket and stores no provider credentials.
- Test on a disposable local Supabase stack before applying remotely. Then verify the owner can CRUD, a second authenticated account sees/changes no rows, anon has no table grants, and cross-owner foreign keys fail.

## Zero-cost realism

This design uses the existing Postgres/Auth capability and adds no paid dependency. Supabase currently lists Free allowances including 500 MB database size per project, 1 GB file storage, 5 GB egress plus 5 GB cached egress, and 500,000 Edge Function invocations; Free projects pause after one week of inactivity and do not include automatic backups. See [current pricing](https://supabase.com/pricing) and [billing/quota documentation](https://supabase.com/docs/guides/platform/billing-on-supabase). The connected project's plan was not exposed by the read-only project metadata, so its plan is not independently confirmed here. This design can be operated within a Free plan for a small prototype, but that is not a guarantee: quotas, email delivery, backups, and provider limits can change or be exceeded. Keep initial records small, use external media references where appropriate, and check the actual organization plan/usage in the dashboard before enabling uploads or automation.

## Next gates

1. Determine who/what applied migration `20261218000001` to the hosted project and confirm that this deployment was intentional.
2. Retrieve the authoritative Blueprint v1 from the Claude.ai Project and compare exact requirements.
3. Recover or deliberately replace the missing Phase 0 migration/test files; do not apply the orphan root SQL as-is.
4. Run the migration chain and RLS tests on a disposable local Supabase instance.
5. Fix the environment variable mismatch and align the actual frontend tree/imports with the documented layout.
6. Verify the deployed baseline against the repository migration, then apply migration `0002` only after separate explicit approval and a recovery plan.
