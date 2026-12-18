# Postloom Development Roadmap

**Status:** Proposed development order  
**Planning dates:** Intentionally unset; implementation schedule will be supplied by the project owner.  
**Product focus:** Facebook-first property-listing content and publishing automation.  
**Current stage:** Core listing and draft workflow implemented; private first-party media upload and draft-media association are being added as the next vertical slice.

## 1. Product objective

Postloom is intended to give a property-listing content operator a repeatable execution advantage in a market where multiple agents and creators may distribute the same property listing.

The product should make it easier to:

1. collect and organize property listings from permitted sources;
2. identify duplicate or updated listings;
3. prepare accurate, differentiated content from the same underlying property facts;
4. organize approved photos and videos, regardless of whether they were captured by the operator or supplied by an owner/agent;
5. schedule and publish content to connected Facebook Pages;
6. record publication outcomes and available performance data; and
7. organize inquiries and follow-up work as that capability is introduced.

Original content creation is valuable, but it is not a prerequisite for the workflow. Postloom must support both original media and media supplied by owners, agents, or other authorized sources. It must preserve source references and usage permissions rather than assume that a publicly visible post grants reuse rights.

## 2. Guiding principles

- **Listing-first data model:** A property listing is the central record. Source posts, media, drafts, publications, metrics, and inquiries attach to it.
- **One canonical record, many executions:** One property may have multiple source posts, content variants, Page publications, and performance snapshots.
- **Source traceability:** Preserve where facts and media came from, when they were observed, and what reuse permission is recorded.
- **Facts stay factual:** AI may improve presentation, but must not invent or silently alter price, availability, location, dimensions, features, or seller claims.
- **Human approval before external effects:** Publishing and other consequential external actions must follow explicit approval rules.
- **Idempotent automation:** Re-running an import or publishing workflow must not create duplicate records or duplicate external posts.
- **Database as source of truth:** Agents and background workers read and update shared application records; they must not maintain disconnected private copies of listing state.
- **Security by default:** Every exposed table requires appropriate Row Level Security (RLS), least-privilege grants, and ownership checks.
- **Incremental delivery:** Build and verify one complete workflow at a time. Do not implement future capabilities prematurely.
- **No assumed dates:** Milestone dates, durations, and sequencing constraints beyond the dependencies below will be filled in after the project owner supplies the schedule.

## 3. Development sequence

### Phase 0 — Reconcile the existing foundation

**Purpose:** Establish exactly what exists in GitHub, local migrations, and the live Supabase project before adding domain tables.

**Work items**
- Recover and review the complete authoritative Master Blueprint v1.0.
- Compare the blueprint with README, implementation plan, implementation report, operations guide, SQL files, and current application code.
- Identify every SQL migration in the repository and verify its intended order.
- Move or reconstruct migration files into the documented `supabase/migrations/` workflow only after reviewing their content and history.
- Reconcile the repository's claims about foundation migrations with the live Supabase migration registry and schema.
- Verify the owner model, including the intended `app_owner` record and `current_user_is_owner()` behavior, against the actual SQL.
- Resolve existing naming and status mismatches between docs and SQL before any dependent code is written.
- Confirm local database test coverage and the real-Supabase verification plan.

**Deliverables**
- A verified baseline inventory.
- A migration reconciliation note.
- A resolved, repository-backed source of truth for the technical blueprint.
- A list of accepted deviations and unresolved decisions.

**Exit criteria**
- The team can identify which migrations are authoritative and which have actually been applied.
- No new domain migration depends on an unverified or missing foundation object.
- Owner isolation and RLS assumptions are explicit and testable.

**Gate:** Do not add property-domain tables until this phase is reviewed.

### Phase 1 — Database design and domain foundation

**Purpose:** Design the data model around the real listing-to-publication workflow.

**Work items**
- Define entity boundaries, relationships, primary keys, foreign keys, unique constraints, deletion behavior, and indexes.
- Define canonical property identity and duplicate-detection strategy without assuming that two posts with similar text always represent the same property.
- Define source-post provenance and permission/usage-rights states.
- Define media metadata and the boundary between database metadata and binary file storage.
- Define content draft versioning, approval states, and supported formats.
- Define connected Facebook Page records separately from publications made to those Pages.
- Reuse the existing generic job registry if it is reconciled and suitable; avoid creating a competing job system.
- Define publication idempotency, retry, reconciliation, and scheduling semantics.
- Define metrics as timestamped observations, not mutable lifetime totals.
- Define how inquiries will link to a listing and, where known, a publication.
- Review data retention, privacy, and deletion rules.
- Produce an ER diagram and a data dictionary before writing the production migration.

**Initial domain areas**
- Listings
- Source posts
- Media assets
- Content drafts and versions
- Connected Pages
- Publications
- Performance snapshots
- Inquiries (later milestone)
- Automation/job records (reuse the reconciled foundation)

**Deliverables**
- Approved ER diagram.
- Table and column specification.
- Constraints and index plan.
- RLS/grant matrix.
- Storage bucket and object-path plan.
- Migration plan and test cases.

**Exit criteria**
- Every proposed table has a clear purpose and owner.
- Every relationship and uniqueness rule has a documented reason.
- RLS policies cover every exposed table.
- Duplicate imports, retries, and repeated publication attempts have defined behavior.
- The design is reviewed before migration SQL is applied.

### Phase 2 — Listing intake and source tracking

**Purpose:** Turn incoming property posts and supplied listing details into structured, reusable records.

**Work items**
- Build a manual listing intake path first.
- Capture property facts in structured fields, with source attribution.
- Save source-post URL, platform, source author/provider when available, and observation time.
- Attach source media references and record the permission status.
- Add import normalization and validation.
- Add duplicate candidates and a review/merge flow; do not auto-merge uncertain matches.
- Preserve source snapshots or selected extracted fields where permitted and useful.
- Track listing status changes, including price and availability updates.

**Deliverables**
- Listing intake UI and service.
- Source-post records.
- Media attachment flow.
- Duplicate review workflow.
- Listing validation rules.

**Exit criteria**
- A listing can be created, reviewed, updated, and traced to its sources.
- Duplicate detection can flag likely matches without silently merging distinct properties.
- Missing or conflicting facts are visible to the operator.

### Phase 3 — Content preparation and approval

**Purpose:** Produce useful content variations from one verified listing record.

**Work items**
- Generate caption and headline alternatives using only verified listing facts.
- Support multiple presentation angles without changing the underlying facts.
- Support text, photo-led, and short-video/reel preparation as the relevant platform capabilities permit.
- Allow manual editing and version history.
- Link each draft to the listing and the media assets it uses.
- Track attribution and usage restrictions for selected assets.
- Add approval states and a clear preview of the final content.
- Keep generated drafts separate from published records.

**Deliverables**
- Content preparation interface.
- Draft/version model.
- Media selection and attribution view.
- Approval workflow.
- Content validation checks.

**Exit criteria**
- An operator can create, edit, compare, approve, and retain multiple variants for one listing.
- No generated content can silently overwrite verified property facts.
- Drafts cannot be published before required approval.

### Phase 4 — Publishing and scheduling

**Purpose:** Reliably publish approved content to the intended Facebook Page(s).

**Work items**
- Verify the supported publishing route and permissions for the connected Page.
- Treat Windsor.ai capabilities and direct Meta integrations as separate integration choices; validate the actual operations before depending on them.
- Store Page identity and connection metadata without placing credentials in ordinary application tables.
- Implement scheduling, queueing, retries, cancellation, and failure visibility.
- Use idempotency keys and publication checkpoints to prevent duplicate external posts.
- Record external post IDs, URLs, timestamps, and final publication status.
- Reconcile uncertain outcomes before retrying a publish request.
- Require an explicit operator approval before publishing unless a later approved policy defines a narrower automation scope.

**Deliverables**
- Page connection model.
- Publishing adapter/service.
- Scheduling and worker flow.
- Publication history.
- Failure and retry handling.

**Exit criteria**
- An approved draft can be published to the selected Page.
- Repeated job delivery does not create duplicate posts.
- Failed and uncertain outcomes are visible and recoverable.
- Secrets remain server-side.

### Phase 5 — Performance intelligence

**Purpose:** Learn which listings and content approaches produce useful attention and engagement.

**Work items**
- Sync only metrics actually exposed by the connected platform/provider.
- Store observations with their measurement timestamp and source.
- Separate post-level metrics from Page-level metrics.
- Handle unavailable metrics and provider changes without inventing zero values.
- Build comparisons by listing, format, content variant, and time window where the data supports them.
- Distinguish engagement from qualified inquiries and completed transactions.
- Surface data freshness and collection failures.

**Deliverables**
- Metrics ingestion workflow.
- Performance snapshot tables.
- Basic reporting views.
- Data freshness and sync status.

**Exit criteria**
- Reports can trace a metric back to its source and observation time.
- Missing data is not misrepresented as zero.
- The operator can identify which content is performing better using comparable measurements.

### Phase 6 — Inquiry management and follow-up

**Purpose:** Connect content distribution to the business outcome: interested buyers and follow-up.

**Work items**
- Create inquiry records with listing and publication references when available.
- Capture source channel, contact details, consent/communication context, and inquiry status.
- Support manual entry first; add automated ingestion only after the permitted integration path is verified.
- Add assignment, notes, status history, and follow-up reminders.
- Avoid treating likes, comments, or generic messages as qualified leads without review.
- Apply appropriate access controls and retention rules to personal information.

**Deliverables**
- Inquiry intake and management.
- Listing/publication attribution.
- Follow-up workflow.
- Basic inquiry reporting.

**Exit criteria**
- An inquiry can be traced to a listing and, when known, to the publication that generated it.
- Personal information is access-controlled and retained only as needed.
- Operators can distinguish new, active, qualified, and closed inquiries.

### Phase 7 — Reliability, optimization, and expansion

**Purpose:** Harden the proven workflow before expanding beyond the initial Facebook/property-listing use case.

**Work items**
- Add operational dashboards for job health, sync freshness, and publication failures.
- Review indexes and query plans against real usage.
- Add backup and restore verification.
- Review RLS, storage policies, API grants, secrets handling, and audit coverage.
- Add agent-assisted workflows only where they reduce measurable operator effort.
- Evaluate other niches and platforms only after the property-listing workflow is reliable.
- Add multi-user or multi-tenant support only if the product's ownership model changes deliberately.

**Exit criteria**
- Critical workflows have tests, monitoring, recovery procedures, and verified backups.
- Security review is complete.
- Expansion decisions are supported by actual usage and product requirements.

## 4. Cross-cutting engineering requirements

### Database and migrations
- Database structure changes must be version-controlled migrations.
- Never make undocumented schema edits directly in production.
- Test migrations against a disposable local database before applying them to a remote environment.
- Verify the resulting schema, constraints, indexes, and RLS policies after each migration.
- Keep production and development environments separate.

### Security and access
- Enable RLS on all tables exposed through the Data API.
- Use explicit owner predicates; an authenticated role alone is not an ownership check.
- Do not use user-editable user metadata for authorization.
- Keep service-role and provider credentials in server-side secrets only.
- Apply separate Storage policies; table RLS does not automatically secure uploaded objects.
- Use least-privilege grants and audit sensitive operations.

### Automation and external side effects
- Persist job state in the database.
- Use idempotency keys for imports and publishing.
- Record checkpoints and external identifiers.
- Treat retries as normal; design for at-least-once delivery.
- Reconcile ambiguous outcomes before repeating a non-idempotent external action.
- Keep approval and cancellation paths available.

### Data quality
- Preserve original source facts and normalized values separately where useful.
- Track when values were observed and by whom/provider.
- Do not silently overwrite a newer verified price or availability with stale source data.
- Mark uncertain extracted values for human review.
- Maintain source attribution and permission state for media.

### Testing
- Unit-test normalization, validation, deduplication, and state transitions.
- Database-test foreign keys, uniqueness, RLS, and ownership.
- Test retries and duplicate job delivery.
- Test publication success, failure, timeout, and uncertain outcomes with mocked adapters before live integration.
- Run the repository's full verification command before deploys.
- Record which checks use local stand-ins and which have been verified against real Supabase/Meta services.

## 5. Proposed initial database scope

The first domain schema should stay intentionally small:

1. `listings` — canonical property record.
2. `source_posts` — external posts or supplied sources from which a listing was identified.
3. `media_assets` — media metadata and storage/source references.
4. `content_drafts` — editable content variants and approval state.
5. `connected_pages` — Facebook Pages available for publishing.
6. `published_posts` — external publication records.
7. `performance_snapshots` — timestamped observations of available post metrics.

The existing generic `jobs`, `job_events`, `audit_events`, `notifications`, and `integration_configs` concepts should be reconciled before reuse. Do not create a second job registry without a documented reason.

Inquiries, agent-specific memory, vector search, multi-tenant organizations, and broad multi-platform abstractions are deliberately deferred until the core workflow demonstrates a need.

## 6. Current repository and environment reconciliation notes

The following were observed during planning on 2026-12-18 and must be resolved before schema implementation:

- The live Supabase project currently reports no application tables and no applied migrations.
- The repository contains a root-level `20261212000001_foundation.sql`, while README describes `supabase/migrations/` as the authoritative migration location.
- The operations guide and implementation report describe foundation objects and multiple migrations, but the current live project does not reflect those claims.
- `docs/MASTER_BLUEPRINT.md` says the full authoritative Blueprint v1.0 has not been copied into the repository.
- Some foundation SQL policy patterns should be reviewed against current Supabase guidance before being reused. In particular, use explicit role targets and ownership predicates; do not rely on deprecated `auth.role()` checks.

These notes are not a declaration that the existing foundation is invalid. They are a request to reconcile repository history, intended local state, and live state before proceeding.

## 7. Schedule and milestone tracking

Dates and durations are intentionally blank until the project owner supplies the schedule.

| Phase | Planned start | Planned finish | Dependencies | Status |
|---|---|---|---|---|
| 0. Foundation reconciliation | TBD | TBD | None | Planning |
| 1. Database design | TBD | TBD | Phase 0 review | Drafting |
| 2. Listing intake | TBD | TBD | Phase 1 approval | Not started |
| 3. Content preparation | TBD | TBD | Phases 1–2 | Not started |
| 4. Publishing | TBD | TBD | Phases 1–3; integration validation | Not started |
| 5. Performance intelligence | TBD | TBD | Phase 4 | Not started |
| 6. Inquiry management | TBD | TBD | Phases 2, 4 and 5 | Not started |
| 7. Hardening and expansion | TBD | TBD | Core workflow proven | Not started |

## 8. Decisions to confirm before implementation

- The exact authoritative content of Blueprint v1.0 and any changes required to it.
- Whether the app remains strictly single-owner or needs multiple operator accounts.
- The initial property fields and supported property categories/transaction types.
- The expected source-post intake methods and the permitted use of each source.
- Which Facebook publishing integration will be the supported production path.
- Which media types and maximum file sizes the first release must support.
- Which performance metrics are available through the connected provider.
- The project owner's milestone schedule.

## 9. Definition of the first complete product workflow

The first meaningful end-to-end release is complete when an operator can:

1. enter or import a property listing with traceable source information;
2. attach permitted media or reference externally hosted media;
3. review and correct structured property facts;
4. prepare and approve a content variant;
5. schedule and publish it to a selected connected Facebook Page;
6. see the publication result and external post reference; and
7. inspect available performance data without confusing missing values with zero.

This is the first vertical slice. Additional platforms, niches, autonomous agents, and advanced analytics should build on this proven path rather than precede it.


## Phase 3A — First-party media library (implementation record)

**Scope:** Add private image/video uploads to the listing media library and allow Content Studio drafts to select those assets. Preserve existing `media_assets.external_url` records and source-post links.

**Implementation**
- Private Supabase Storage bucket: `postloom-media`; authenticated owner-only object access, with object keys scoped as `{auth.uid()}/{listing_id}/{uuid}.{extension}`.
- Existing `media_assets.storage_path`, `mime_type`, `file_size_bytes`, and `metadata` fields are reused.
- New `content_draft_media` join table links a platform-specific draft to assets from the same listing and owner.
- Content Studio supports multiple image/video selection, private signed previews, multiple file uploads, file-type/size validation, and deletion.
- Upload limit is 100 MiB per file; allowed MIME types are JPEG, PNG, WebP, GIF, HEIC, MP4, QuickTime and WebM.
- External URL assets remain in the existing media_assets model and are not migrated or deleted.

**Verification gate:** Migration SQL, CI typecheck/tests/build/bundle scan, deployed browser upload/read/delete, signed URL access, and owner-isolation checks must all pass before this phase is marked complete. Upload progress is byte-level via XMLHttpRequest events; resumable/TUS uploads are not included in this initial slice.


### Phase 3A — First-party media library delivery status (2026-12-18)

**Implemented, merged, and deployed.** PR #6 is merged at `bbf490327961397850a01e7946739f78e4063f3c`. Private Storage bucket, owner-scoped object policies, media library UI, and same-listing/same-owner draft associations are deployed. Full local migration replay, pgTAP, frontend verification, and 34 Auth/API checks—including Storage upload/read/delete and stranger denial—passed. Hosted bucket and RLS configuration were queried after migration application. Production deployment is READY.
