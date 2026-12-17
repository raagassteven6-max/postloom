# Postloom Database Design — Initial Proposal

**Status:** Draft for review; not approved for migration  
**Date:** 2026-12-18  
**Target:** Existing Postloom Supabase/PostgreSQL project

> This document proposes a domain schema only. It does not modify the live database. Recover and reconcile the full Master Blueprint v1.0 and existing foundation migrations before implementation.

## 1. Design objective

Postloom's database is the system of record for property listings and the work performed around them. Facebook and Windsor.ai are external sources/integration channels, not Postloom's database.

One canonical listing may have:
- multiple source posts;
- multiple media assets;
- multiple content drafts and revisions;
- publications to one or more connected Pages;
- multiple performance observations;
- later, multiple buyer inquiries.

Postloom should store the data needed to manage this workflow, not mirror all Facebook content.

## 2. Architecture boundaries

| Data | Store |
|---|---|
| Canonical property facts and workflow | PostgreSQL |
| Source post identity, URL, permitted snapshot, provenance | PostgreSQL |
| Authorized uploaded/generated binary media | Private Supabase Storage |
| External media not copied | External reference plus provenance/rights metadata |
| Draft text, revisions, approval | PostgreSQL |
| Page identity and safe connection metadata | PostgreSQL |
| Credentials/tokens | Server-side secret handling only; never ordinary tables or browser code |
| Publication IDs, URLs, outcomes | PostgreSQL |
| Provider performance observations | PostgreSQL, timestamped |
| Job state and retries | Reconciled existing job foundation |

## 3. Relationship overview

```mermaid
erDiagram
    LISTINGS ||--o{ SOURCE_POSTS : identified_from
    LISTINGS ||--o{ MEDIA_ASSETS : has
    LISTINGS ||--o{ CONTENT_DRAFTS : prepared_as
    CONTENT_DRAFTS ||--o{ CONTENT_DRAFT_ASSETS : selects
    MEDIA_ASSETS ||--o{ CONTENT_DRAFT_ASSETS : attached
    CONTENT_DRAFTS ||--o{ PUBLISHED_POSTS : published_as
    CONNECTED_PAGES ||--o{ PUBLISHED_POSTS : receives
    PUBLISHED_POSTS ||--o{ PERFORMANCE_SNAPSHOTS : measured_by
    LISTINGS ||--o{ INQUIRIES : receives
    PUBLISHED_POSTS o|--o{ INQUIRIES : attributed_to
```

`INQUIRIES` is a later-phase table and is not required for the first migration.

## 4. Proposed tables

### 4.1 listings

Canonical property record; deliberately distinct from any social post.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | Internal stable ID |
| owner_id | uuid FK auth.users | Owner isolation; reconcile with app_owner design |
| internal_reference | text nullable | Human-friendly reference |
| title | text | Working title |
| property_type | text | House, condo, lot, commercial, etc. |
| transaction_type | text | Sale, rent, lease; values TBD |
| workflow_status | text | Postloom workflow state |
| availability_status | text | Available, reserved, sold, rented, unknown |
| price_amount | numeric nullable | Numeric value, not formatted text |
| currency_code | char(3) | ISO currency code; likely PHP initially |
| address_text | text nullable | Display/source address |
| city, province, region | text nullable | Normalized location |
| country_code | char(2) | ISO country |
| latitude, longitude | numeric nullable | Optional |
| bedrooms, bathrooms | numeric nullable | Where applicable |
| floor_area_sqm, lot_area_sqm | numeric nullable | Where applicable |
| description | text nullable | Verified facts |
| features | jsonb | Flexible feature metadata, validated by app |
| source_last_verified_at | timestamptz nullable | Last verification time |
| created_at, updated_at | timestamptz | UTC |
| archived_at | timestamptz nullable | Soft archive |

**Integrity:** Do not uniquely identify a property by title, price, or address alone. Similarity matching should create duplicate candidates for human review, not silently merge records. Keep workflow status separate from market availability.

**Candidate indexes:** (owner_id, updated_at DESC); (owner_id, workflow_status, updated_at DESC); add location/type indexes only for real query patterns.

### 4.2 source_posts

One listing may be found in several external posts.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | Internal ID |
| owner_id | uuid FK auth.users | Owner isolation |
| listing_id | uuid FK listings | Canonical listing |
| platform | text | Facebook initially |
| source_url | text | Original URL |
| external_post_id | text nullable | Provider ID |
| source_author_name/id | text nullable | Attribution metadata |
| source_published_at | timestamptz nullable | Original publish time |
| first_seen_at, last_seen_at | timestamptz | Observation history |
| permission_status | text | unknown, permitted, restricted, denied, review_required |
| permission_notes | text nullable | Basis and limits |
| source_snapshot | jsonb | Minimal permitted structured snapshot |
| created_at, updated_at | timestamptz | UTC |

Use a stable external ID scoped by platform for uniqueness where available; normalized URL can be a fallback. Preserve provenance. Public visibility or competitors resharing a post does not itself prove permission for Postloom to download, store, edit, or republish its media.

### 4.3 media_assets

Metadata and references for images/videos. Binary files go to Storage only when Postloom is authorized to store them.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | Asset ID |
| owner_id | uuid FK auth.users | Owner isolation |
| listing_id | uuid FK listings | Related property |
| source_post_id | uuid FK source_posts nullable | Originating source |
| origin_type | text | operator_captured, owner_supplied, agent_supplied, third_party_reference, generated |
| media_type | text | image, video, document, other |
| storage_bucket, storage_path | text nullable | Private Storage reference |
| external_url | text nullable | Authorized external reference |
| mime_type | text nullable | Detected type |
| file_size_bytes | bigint nullable | File size |
| checksum_sha256 | text nullable | Integrity/deduplication hint |
| rights_status | text | unknown, permitted, restricted, denied, review_required |
| attribution_text | text nullable | Required credit |
| captured_at | timestamptz nullable | Capture time |
| metadata | jsonb | Dimensions, duration, technical metadata |
| created_at, updated_at | timestamptz | UTC |

Require either a Storage path or external URL. Keep Storage private; use access policies and signed URLs as appropriate. A matching checksum does not establish reuse rights.

### 4.4 content_drafts

A listing can have many content variants and revisions.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | Draft ID |
| owner_id | uuid FK auth.users | Owner isolation |
| listing_id | uuid FK listings | Canonical property |
| parent_draft_id | uuid FK content_drafts nullable | Parent/version relationship |
| platform | text | Facebook initially |
| format | text | text, photo_post, video, reel, carousel; verify supported formats |
| status | text | draft, needs_review, approved, rejected, archived |
| title | text nullable | Internal label |
| caption | text | Post copy |
| creative_brief | text nullable | Intended angle |
| facts_snapshot | jsonb | Listing facts used |
| generation_metadata | jsonb | Safe model/provider/version metadata |
| approved_at | timestamptz nullable | Approval time |
| created_at, updated_at | timestamptz | UTC |

Use a relational join table `content_draft_assets` with `draft_id`, `media_asset_id`, `position`, and `role` to preserve media order and purpose. New edits should preserve revisions; do not silently overwrite approved copy. Material listing fact changes should trigger re-review.

### 4.5 connected_pages

Facebook Pages configured for publishing, distinct from ad accounts.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | Internal ID |
| owner_id | uuid FK auth.users | Owner isolation |
| provider | text | Facebook initially |
| external_page_id | text | Provider Page ID |
| page_name | text | Display name |
| connection_status | text | connected, degraded, disconnected, needs_reauth |
| capabilities | jsonb | Verified scopes/operations, not assumed |
| last_validated_at | timestamptz nullable | Validation time |
| created_at, updated_at | timestamptz | UTC |

Unique (owner_id, provider, external_page_id). Do not store access tokens or secrets here.

### 4.6 published_posts

Record of each intended and completed publication.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | Internal ID |
| owner_id | uuid FK auth.users | Owner isolation |
| content_draft_id | uuid FK content_drafts | Approved draft |
| connected_page_id | uuid FK connected_pages | Target Page |
| provider | text | Facebook |
| external_post_id | text nullable | Provider ID |
| external_post_url | text nullable | Provider URL |
| status | text | queued, publishing, published, failed, outcome_unknown, cancelled |
| scheduled_at | timestamptz nullable | Intended time |
| published_at | timestamptz nullable | Confirmed time |
| failure_code | text nullable | Safe code |
| failure_summary | text nullable | Redacted diagnostic |
| idempotency_key | text | Unique intended publication key |
| provider_response_metadata | jsonb | Minimal redacted metadata |
| created_at, updated_at | timestamptz | UTC |

Unique idempotency key. Add unique (provider, connected_page_id, external_post_id) when external ID is not null. A timeout may mean the provider accepted the post; mark uncertain outcomes and reconcile before retrying.

### 4.7 performance_snapshots

Point-in-time observations, not mutable lifetime totals.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | Snapshot ID |
| owner_id | uuid FK auth.users | Owner isolation |
| published_post_id | uuid FK published_posts | Publication measured |
| observed_at | timestamptz | Collection time |
| period_start, period_end | timestamptz nullable | Provider window |
| provider | text | Source provider |
| metrics | jsonb | Only metrics actually returned |
| raw_dimensions | jsonb | Safe breakdown dimensions |
| created_at | timestamptz | Ingestion time |

Index (published_post_id, observed_at DESC). Preserve missing metrics as missing/null, not zero. Do not sum non-additive metrics across breakdowns.

### 4.8 later: inquiries

Deferred until intake and privacy requirements are known. Likely fields: id, owner_id, listing_id, optional published_post_id, contact details, source channel, received_at, status, qualification state, notes, consent/communication context, and timestamps. Personal information requires a separate access, retention, and privacy review.

## 5. Reconcile and reuse the existing foundation

The root-level SQL file describes `jobs`, `job_events`, `audit_events`, `notifications`, and `integration_configs`. Reuse these concepts if the migrations and live implementation are reconciled; do not create a competing job registry.

Before depending on them:
- verify the documented `app_owner` and `current_user_is_owner()` objects exist in the authoritative migration set;
- reconcile root-level SQL with the documented `supabase/migrations/` directory;
- verify job states, scheduling/lease fields, idempotency, and checkpoint behavior;
- review all RLS policies against current Supabase guidance;
- confirm audit/job event append-only controls;
- ensure integration metadata contains no credentials.

## 6. Ownership, RLS, and grants

Current product direction is private and single-owner, but the database must enforce this rather than relying on UI filters.

- Owner-scoped tables carry `owner_id`.
- Browser access must require an authenticated user matching the owner and passing the reconciled owner gate.
- Child policies must validate access through their parent or enforce consistent owner references.
- Every table exposed via the Data API must have RLS enabled and deliberate grants.
- `TO authenticated` alone is not ownership authorization.
- Avoid user-editable `user_metadata` for authorization.
- Service credentials remain server-side; service-role access bypasses RLS and requires trusted server logic.
- Storage has independent RLS policies; app-table policies do not protect Storage objects.

## 7. Storage proposal

- Private bucket for uploaded and generated media.
- Store bucket/path, not permanent public URLs.
- Candidate object path: `{owner_id}/{listing_id}/{asset_id}.{ext}`.
- Apply Storage RLS for read/upload/update/delete.
- Account for SELECT, INSERT, and UPDATE when using upsert.
- Use short-lived signed URLs for previews where appropriate.
- Keep third-party media as external references unless a permitted copy is explicitly justified.

## 8. Migration and test sequence

1. Reconcile existing migration history and owner foundation.
2. Add listings, source_posts, and media_assets with constraints and RLS.
3. Add content_drafts and content_draft_assets.
4. Add connected_pages and published_posts.
5. Add performance_snapshots.
6. Add inquiries only after privacy/intake decisions.

Generate migration files using the repository's verified Supabase CLI workflow. Test locally before remote application. Verify foreign keys, uniqueness, RLS, grants, Storage access, and idempotency. Do not apply this draft directly to production.

## 9. Open design decisions

1. Will Postloom remain single-owner, or need a separate sister/operator login?
2. Which property fields are mandatory at intake?
3. Can one physical property have separate listing records for distinct sale/rent campaigns?
4. What intake methods come first: manual form, URL, upload, or provider-supported import?
5. Which media may be copied to Storage versus referenced externally?
6. Which publishing integration is the supported production route?
7. Which Facebook formats are required for the first release?
8. Which metrics are actually exposed by the connected Page provider?
9. What retention rules apply to old listings, media, source snapshots, and inquiry data?

## 10. Current reconciliation facts (2026-12-18)

- Live Supabase currently reports zero application tables and zero applied migrations.
- Repository README identifies `supabase/migrations/` as the only schema-change path.
- A root-level `20261212000001_foundation.sql` exists, outside that documented path.
- `docs/MASTER_BLUEPRINT.md` states that the authoritative Blueprint v1.0 has not been copied into the repository.
- Existing docs describe foundation objects and migrations that are not reflected in the current live project.
- The root SQL contains an `auth.role()` policy that should be reviewed against current guidance; prefer explicit role targets and ownership predicates.

These observations require reconciliation; they are not permission to replace or discard existing design decisions.

## 11. References

- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control)
- [Supabase Data API Security](https://supabase.com/docs/guides/api/securing-your-api)
- [The Supabase way to build](https://supabase.com/docs/guides/getting-started/the-supabase-way-to-build)
