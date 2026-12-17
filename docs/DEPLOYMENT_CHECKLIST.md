# Postloom deployment checklist

**Purpose:** The ongoing record of roadmap work that is actually implemented, deployed, and verified. Update this file whenever an item's status changes.

## Status definitions

- **PLANNED** — not started.
- **IN PROGRESS** — work has started but is incomplete.
- **COMMITTED** — versioned in GitHub; not deployed.
- **DEPLOYED** — applied to a named environment.
- **VERIFIED** — deployed and passed the stated environment-specific checks.
- **BLOCKED** — a named dependency or decision prevents progress.
- **DEFERRED** — deliberately postponed to a later phase.

A Git commit is not a deployment. A static review is not a passing test. A local test is not hosted verification.

## Deployment record

| Date (Asia/Manila) | Environment | Item | Status | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|---|
| 2026-12-18 | GitHub main | Initial listing/source/media migration | COMMITTED | `6b0c0b88d4d70cd0cafd48f12b85a2789e5ce29f` initial; `3070a50d9c1894c67c47f1b18a3f12f1dde8ecba` hardening; `79073c67968d0850c24fdad41732e839f130d486` correction — `supabase/migrations/20261218000001_initial_listings.sql` | Fetched from GitHub main; final file contains 4 tables and 3 owner policies | Hosted Supabase untouched; migration not executed |
| 2026-12-18 | GitHub main | Architecture decision | COMMITTED | `3310a931c44e9c7bad2eb8215bc204b97bf6a96b` initial; `b8055e7b64b1cf896fbcd6e5c8c1b58e9e286018` current content revision — `docs/DATABASE_DESIGN_DECISION.md` | Fetched from GitHub main | Full Blueprint v1 source not available |
| 2026-12-18 | GitHub main | Structural migration checks | COMMITTED | `f44d0c361eeeb08e914c9d7fda260348464f33ee` — `supabase/tests/20261218000001_initial_listings_checks.sql` | Fetched from GitHub main | Checks not executed |
| 2026-12-18 | GitHub main | Ongoing deployment checklist | COMMITTED | `d01dc7a6118215706ac47356cfc3edf18535ad88` initial; later revisions on main | Fetched from GitHub main | This is the running ledger |

## Phase 0 — Foundation reconciliation

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Repository structure and frontend shell | IN PROGRESS | — | Existing repository history | Current Git tree has root-level React files; README describes a `src/` layout not present in tree | Reconcile actual tree before extending UI |
| Owner lock and Auth/RLS foundation | BLOCKED | — | Root SQL is outside documented migration path | Hosted project has zero tables and zero applied migrations | Root SQL does not create documented `app_owner` |
| Shared jobs, job events, audit and notifications | BLOCKED | — | `20261212000001_foundation.sql` at repository root | Hosted project has zero applied migrations | Do not apply orphan SQL before reconciliation |
| Environment configuration | BLOCKED | — | `env.ts`, `.env.example`, operations docs | `env.ts` reads `VITE_SUPABASE_ANON_KEY`; docs/example use `VITE_SUPABASE_PUBLISHABLE_KEY` | Align before deployment |
| Unit/database test suite | BLOCKED | — | Phase 0 report describes files absent from current Git tree | Reported tests cannot be reproduced from current checked-out tree | Restore missing migration/test harness |
| Hosted Auth/RLS verification | BLOCKED | — | None | Read-only inspection on 2026-12-18: no public tables or migrations | Requires controlled deployment and owner/stranger tests |
| Cloudflare Pages deployment | PLANNED | — | — | No deployment evidence found | Wait for build/env checks |
| External integration feasibility prototype | DEFERRED | — | — | No live provider API validation in this work | Validate each required operation separately |

## Phase 1 — Database design and domain foundation

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Practical domain model decision | COMMITTED | — | `docs/DATABASE_DESIGN_DECISION.md` | Fetched from GitHub main | Full old Blueprint still needed for exact reconciliation |
| Listing/source/media schema | COMMITTED | — | Migration commits listed above | Fetched final migration from GitHub main; static review only | Not deployed or executed |
| RLS, grants and owner-scoped foreign keys | COMMITTED | — | Same migration | Three owner policies and composite owner FKs present in final SQL | Must test with owner and second account |
| Structural migration checks | COMMITTED | — | `supabase/tests/20261218000001_initial_listings_checks.sql` | Fetched from GitHub main | Not run |
| Local migration and behavioral RLS test harness | BLOCKED | — | — | Current tree lacks documented migration runner and required local test infrastructure | Restore before hosted rollout |
| Private media Storage bucket and policies | DEFERRED | — | — | No bucket created | Add with actual upload workflow |
| Draft, publication, analytics and inquiry tables | DEFERRED | — | — | Not implemented | Add in later phases only when needed |

## Phase 2 — Listing intake and source tracking

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Manual listing intake UI/service | PLANNED | — | — | — | Verified facts and explicit unknowns |
| Source-post capture and provenance | PLANNED | — | — | — | Platform, URL, author and observation time |
| Media references and permission tracking | PLANNED | — | — | — | Original and supplied media supported |
| Duplicate candidate review | PLANNED | — | — | — | Human review; no silent auto-merge |

## Phase 3 — Content preparation and approval

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Content variations from verified facts | PLANNED | — | — | — | Generated copy cannot invent property facts |
| Draft editing and version history | PLANNED | — | — | — | Drafts separate from publications |
| Media selection and attribution | PLANNED | — | — | — | Respect recorded rights/permissions |
| Approval and preview workflow | PLANNED | — | — | — | Approval before external publishing |

## Phase 4 — Publishing and scheduling

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Facebook Page connection model | PLANNED | — | — | — | Store identity/capabilities, not plaintext credentials |
| Secure publishing adapter | PLANNED | — | — | — | Validate provider permissions and secret handling |
| Scheduling, idempotency and recovery | PLANNED | — | — | — | Add durable jobs when real background work is implemented |
| Publication history | PLANNED | — | — | — | Record provider IDs and outcomes |

## Phase 5 — Performance intelligence

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Metrics ingestion | PLANNED | — | — | — | Only fields actually returned by provider |
| Timestamped performance snapshots | PLANNED | — | — | — | Missing metrics remain missing, not zero |
| Reporting and freshness indicators | PLANNED | — | — | — | Trace metrics to source and observation time |

## Phase 6 — Inquiry management and follow-up

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Inquiry capture and listing attribution | DEFERRED | — | — | — | Add after privacy/retention review |
| Contact access controls and retention | PLANNED | — | — | — | Personal data requires explicit handling |
| Follow-up workflow and reporting | PLANNED | — | — | — | Manual intake first |

## Phase 7 — Reliability, optimization and expansion

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Operational health/failure dashboard | PLANNED | — | — | — | Once asynchronous workflows exist |
| Index/query review | PLANNED | — | — | — | Based on observed workload |
| Backup and restore verification | BLOCKED | — | — | Hosted plan and backup policy not confirmed | Required before production reliance |
| Security/RLS/Storage/secrets review | IN PROGRESS | — | Initial migration commits above | Static review only; hosted schema still empty | Repeat after local and hosted tests |
| Agent-assisted workflows | DEFERRED | — | — | — | Only where measurable benefit exists |
| Other platforms/niches or multi-user support | DEFERRED | — | — | — | Outside private single-owner prototype |

## How to update this ledger

1. Add the exact date and environment for every state change.
2. Record the commit SHA and migration filename where applicable.
3. Record the actual deployment target: local, staging, or hosted production.
4. Record the test command/output or dashboard/API evidence.
5. Never mark an item DEPLOYED or VERIFIED based only on a GitHub commit.
6. If a deployment is rolled back, retain the history and add a rollback entry rather than erasing the earlier event.
