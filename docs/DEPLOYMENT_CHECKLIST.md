# Postloom deployment checklist

**Purpose:** Ongoing record of what has actually been deployed and verified against the development roadmap. Update this file whenever a roadmap deliverable changes state.

## Status definitions

- **PLANNED** — described, not yet implemented.
- **IN PROGRESS** — implementation work has begun but is not complete.
- **COMMITTED** — code/documentation is committed to GitHub but is not deployed.
- **DEPLOYED** — applied to the named environment.
- **VERIFIED** — deployed and passed the stated environment-specific verification.
- **BLOCKED** — cannot proceed until a named dependency or decision is resolved.
- **DEFERRED** — intentionally postponed to a later milestone.

A Git commit is not a deployment. A local test is not hosted verification. Always record environment and evidence.

## Deployment record

| Date (Asia/Manila) | Environment | Item | Status | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|---|
| 2026-12-18 | GitHub main | Initial listing/source/media migration | COMMITTED | `6b0c0b88d4d70cd0cafd48f12b85a2789e5ce29f` (initial) + `3070a50d9c1894c67c47f1b18a3f12f1dde8ecba` (hardening) — `supabase/migrations/20261218000001_initial_listings.sql` | Fetched from GitHub main after commits; structural SQL check committed separately | Hosted Supabase untouched; SQL tests not run |
| 2026-12-18 | GitHub main | Ongoing deployment checklist | COMMITTED | `d01dc7a6118215706ac47356cfc3edf18535ad88` (created); subsequent ledger updates on main | Fetched from GitHub main after final update | This file is the running ledger |

| 2026-12-18 | GitHub main | Architecture decision | COMMITTED | `3310a931c44e9c7bad2eb8215bc204b97bf6a96` — `docs/DATABASE_DESIGN_DECISION.md` | File fetched successfully after commit | Full prior Blueprint v1 still unavailable |\n| 2026-12-18 | GitHub main | Structural migration checks | COMMITTED | `f44d0c361eeeb08e914c9d7fda260348464f33ee` — `supabase/tests/20261218000001_initial_listings_checks.sql` | GitHub file fetched successfully after commit | SQL checks are not yet executed |\n\n| 2026-12-18 | GitHub main | Architecture decision | COMMITTED | `3310a931c44e9c7bad2eb8215bc204b97bf6a96b` (created); latest revision commit `b8055e7b64b1cf896fbcd6e5c8c1b58e9e286018` | Fetched from GitHub main | Full prior Blueprint v1 unavailable |\n\n## Phase 0 — Foundation reconciliation

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Repository structure and frontend shell | IN PROGRESS | — | Existing repository history | Current tree contains root-level React files; documented `src/` layout is not present in the current tree | Reconcile actual tree before extending UI |
| Owner lock and Auth/RLS foundation | BLOCKED | — | Root SQL does not define documented `app_owner` | Hosted project has no tables/migrations; root SQL differs from docs | Recover missing migration set or replace deliberately |
| Shared jobs/job-events/audit/notifications | BLOCKED | — | `20261212000001_foundation.sql` is at repository root, not migration directory | Hosted project has zero applied migrations | Do not apply orphan SQL before reconciliation |
| Environment configuration | BLOCKED | — | Existing `env.ts`, `.env.example`, `docs/OPERATIONS.md` | Variable names conflict (ANON_KEY vs PUBLISHABLE_KEY) | Fix and test before deployment |
| Unit/database test suite | BLOCKED | — | Report describes tests/migrations absent from current Git tree | Cannot reproduce report's claimed local DB tests from current tree | Restore test harness and migration files |
| Hosted Auth/RLS verification | BLOCKED | — | None | Read-only hosted inspection: zero public tables, zero migrations | Requires migration, owner account and controlled test |
| Cloudflare Pages deployment | PLANNED | — | — | No deployment evidence in current tree | Deploy only after build/env checks |
| External integration feasibility prototype | DEFERRED | — | — | No provider API tests evidenced here | Credentials and endpoint-specific validation required |

## Phase 1 — Database design and domain foundation

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Approved domain model | IN PROGRESS | — | `docs/DATABASE_DESIGN_DRAFT.md` | Design draft exists; full Blueprint v1 unavailable | This first increment intentionally narrows scope |
| Listing/source/media schema | COMMITTED | — | `supabase/migrations/20261218000001_initial_listings.sql` (pending commit verification) | Static review only; local Supabase migration tests not run | Not deployed |
| RLS/grant matrix and cross-owner references | COMMITTED | — | Same migration | Static SQL review only | Must test with owner + second account |
| Private media Storage bucket and policies | DEFERRED | — | — | No bucket created | Add when upload workflow is implemented |
| Draft/publication/analytics/inquiry tables | DEFERRED | — | — | Not implemented | Add in the relevant roadmap phase |
| Local migration and RLS test harness | BLOCKED | — | — | Current repository lacks documented migration/test files and local runner | Restore harness before hosted rollout |

## Phase 2 — Listing intake and source tracking

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Manual listing intake UI/service | PLANNED | — | — | — | Start with verified fields and unknown values |
| Source-post capture and provenance | PLANNED | — | — | — | URL, platform, author, observation times |
| Media references and permission tracking | PLANNED | — | — | — | Original and supplied media both supported |
| Duplicate candidate review | PLANNED | — | — | — | Human review; never auto-merge uncertain matches |

## Phase 3 — Content preparation and approval

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Content variations from verified facts | PLANNED | — | — | — | No invented or silently changed property facts |
| Draft editing/version history | PLANNED | — | — | — | Separate drafts from published records |
| Media selection/attribution | PLANNED | — | — | — | Enforce permission review |
| Approval and preview workflow | PLANNED | — | — | — | No publish before approval |

## Phase 4 — Publishing and scheduling

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Facebook Page connection model | PLANNED | — | — | — | Store identity/capabilities only |
| Secure publishing adapter | PLANNED | — | — | — | Credentials server-side; validate actual provider operation |
| Scheduling, idempotency and recovery | PLANNED | — | — | — | Add durable jobs only when needed |
| Publication history | PLANNED | — | — | — | Store provider IDs and outcomes |

## Phase 5 — Performance intelligence

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Metrics ingestion | PLANNED | — | — | — | Only metrics actually returned |
| Timestamped performance snapshots | PLANNED | — | — | — | Missing metrics remain missing, not zero |
| Basic reporting and freshness | PLANNED | — | — | — | Trace to provider and observation time |

## Phase 6 — Inquiry management and follow-up

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Inquiry capture and listing attribution | DEFERRED | — | — | — | Add after privacy/retention review |
| Contact access controls and retention | PLANNED | — | — | — | Personal data needs explicit handling |
| Follow-up and reporting | PLANNED | — | — | — | Manual intake first |

## Phase 7 — Reliability, optimization and expansion

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Operational health/failure dashboard | PLANNED | — | — | — | Only once asynchronous workflows exist |
| Index/query review | PLANNED | — | — | — | Use observed workload |
| Backup and restore verification | BLOCKED | — | — | Hosted plan/backup policy not verified | Complete before production reliance |
| Security/RLS/Storage/secrets review | IN PROGRESS | — | Initial migration commit pending | Static review only; hosted schema currently empty | Repeat after local and hosted tests |
| Agent-assisted workflows | DEFERRED | — | — | — | Add only where measurable benefit exists |
| Other platforms/niches or multi-user support | DEFERRED | — | — | — | Not part of the private single-owner prototype |

## How to update this ledger

For every state change:
1. Add the exact date and environment.
2. Record the commit SHA and migration filename, if applicable.
3. Record the actual deployment target (local, staging, or hosted production).
4. Record test command/output or dashboard/API evidence.
5. Do not mark an item DEPLOYED or VERIFIED based only on a GitHub commit.
6. If a deployment is rolled back, retain the history and add a rollback entry rather than erasing the earlier event.
