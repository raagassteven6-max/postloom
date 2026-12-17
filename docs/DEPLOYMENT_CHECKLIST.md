# Postloom deployment checklist

**Purpose:** Ongoing record of roadmap items actually implemented, deployed, and verified. Update this file whenever an item's status changes.

## Status definitions

- **PLANNED** — not started.
- **IN PROGRESS** — work has started but is incomplete.
- **COMMITTED** — versioned in GitHub; not necessarily deployed.
- **DEPLOYED** — applied to a named environment.
- **VERIFIED** — deployed and passed the stated environment-specific checks.
- **BLOCKED** — a named dependency or decision prevents progress.
- **DEFERRED** — deliberately postponed.

A Git commit is not a deployment. A static review is not a passing test. A local test is not hosted verification.

## Deployment record

| Date (Asia/Manila) | Environment | Item | Status | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|---|
| 2026-12-18 | Supabase Postloom | Initial listing/source/media migration | DEPLOYED (observed; provenance unknown) | `20261218000001_initial_listings` — `supabase/migrations/20261218000001_initial_listings.sql`; repository restore commit `d6b8c71b6e852ca0e24029efc7b940b3bd6db178` | Hosted migration history contains version `20261218000001`; hosted tables match baseline DDL | This run did not apply it; appeared after the initial empty-schema inspection |
| 2026-12-18 | Supabase Postloom | URL integrity follow-up | DEPLOYED (observed; provenance unknown) | `20261218000002_tighten_source_media_urls` — `supabase/migrations/20261218000002_tighten_source_media_urls.sql`; GitHub commit `12bc371f5c23ea09b11a1d981955733b4dcd2e5d` | Hosted migration history contains version `20261218000002`; live source/media constraints require HTTP(S) URLs | This run did not apply it; appeared after the migration file was committed |
| 2026-12-18 | GitHub main | Architecture decision | COMMITTED | `3310a931c44e9c7bad2eb8215bc204b97bf6a96b` initial; latest content revision `040d7772da696a3ec042e478dd8de82c1e12be87` — `docs/DATABASE_DESIGN_DECISION.md` | Fetched from GitHub main | Full prior Blueprint v1 unavailable |
| 2026-12-18 | GitHub main | Structural migration checks | COMMITTED | `f44d0c361eeeb08e914c9d7fda260348464f33ee` initial; `752c662eee741f3ce527e395a6e929d0a27dbde3` updated — `supabase/tests/20261218000001_initial_listings_checks.sql` | Fetched from GitHub main | Not executed |
| 2026-12-18 | GitHub main | Ongoing deployment checklist | COMMITTED | `d01dc7a6118215706ac47356cfc3edf18535ad88` initial; later revisions on main | Fetched from GitHub main | This is the running ledger |

## Phase 0 — Foundation reconciliation

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Repository structure and frontend shell | IN PROGRESS | — | Existing repository history | Current Git tree has root-level React files; README describes a `src/` layout not present in tree | Reconcile actual tree before extending UI |
| Owner lock table and helper | DEPLOYED (owner not configured) | 2026-12-18 (observed) | Migration `20261218000001` | Hosted `app_owner` exists with RLS enabled; row count is 0 | Deployment origin unknown; do not insert owner until account is confirmed |
| Shared jobs, job events, audit and notifications | BLOCKED | — | `20261212000001_foundation.sql` at repository root | Not present in hosted migration history | Root SQL does not match documented Phase 0 design; reconcile first |
| Environment configuration | BLOCKED | — | `env.ts`, `.env.example`, operations docs | `env.ts` reads `VITE_SUPABASE_ANON_KEY`; docs/example use `VITE_SUPABASE_PUBLISHABLE_KEY` | Align before deployment |
| Unit/database test suite | BLOCKED | — | Phase 0 report describes files absent from current Git tree | Reported tests cannot be reproduced from current tree | Restore missing migration/test runner |
| Hosted Auth/RLS behavioral verification | BLOCKED | — | Migration `20261218000001` | Hosted domain tables have RLS and owner policies; no owner row and no owner/stranger behavioral test | Structural observation only, not full security verification |
| Cloudflare Pages deployment | PLANNED | — | — | No deployment evidence found | Wait for build/env checks |
| External integration feasibility prototype | DEFERRED | — | — | No live provider API validation in this work | Validate each required operation separately |

## Phase 1 — Database design and domain foundation

| Deliverable | Status | Deployment date | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|---|
| Practical domain model decision | COMMITTED | — | `docs/DATABASE_DESIGN_DECISION.md` | Fetched from GitHub main | Full Blueprint v1 still needed for exact reconciliation |
| Listing/source/media schema baseline | DEPLOYED (provenance unknown; structural checks observed) | 2026-12-18 (observed) | `20261218000001_initial_listings` | Four hosted tables exist; all row counts 0; migration history confirms version | This run did not apply it; appeared between read-only inspections |
| RLS, grants and owner-scoped foreign keys | DEPLOYED (structurally observed; behavior unverified) | 2026-12-18 (observed) | `20261218000001_initial_listings` | Three authenticated owner policies observed; anon lacks SELECT; authenticated has SELECT subject to RLS; composite owner FKs exist | No owner row; do not mark VERIFIED |
| URL integrity follow-up | DEPLOYED (provenance unknown; structural check observed) | 2026-12-18 (observed) | `20261218000002_tighten_source_media_urls.sql` | Migration history confirms version; live constraints contain HTTP(S) regex | This run did not apply it; appeared between read-only inspections |
| Structural migration checks | COMMITTED | — | `supabase/tests/20261218000001_initial_listings_checks.sql` | Fetched from GitHub main | Not run; behavioral owner/stranger test procedure included |
| Local migration and behavioral RLS test harness | BLOCKED | — | — | Current tree lacks documented migration runner | Restore before further remote changes |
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
| Security/RLS/Storage/secrets review | IN PROGRESS | — | Migration `20261218000001` plus follow-up `0002` | Static and read-only structural review only | Repeat after controlled tests |
| Agent-assisted workflows | DEFERRED | — | — | — | Only where measurable benefit exists |
| Other platforms/niches or multi-user support | DEFERRED | — | — | — | Outside private single-owner prototype |

## How to update this ledger

1. Add the exact date and environment for every state change.
2. Record the commit SHA and migration filename where applicable.
3. Record the actual deployment target: local, staging, or hosted production.
4. Record the test command/output or dashboard/API evidence.
5. Never mark an item VERIFIED based only on a GitHub commit or catalog inspection.
6. If a deployment is rolled back, retain the history and add a rollback entry rather than erasing the earlier event.


## Reconciliation update — 2026-12-18 (Asia/Manila)

This section supersedes earlier Phase 0 status notes above where they describe the pre-reconciliation repository tree. Work is committed to the separate branch `reconcile/phase-0-with-domain-main` and proposed in PR #2; it is **not merged into main**.

| Deliverable | Status | Commit / migration | Verification evidence | Notes |
|---|---|---|---|---|
| Restore active `src/` React application tree | COMMITTED (PR #2 pending) | Reconciliation branch | Git tree contains the app shell, auth context, protected routes, login/dashboard modules and styles | Root-level legacy copies are retained; active Vite entry is `src/main.tsx` |
| Restore strict public environment validation | COMMITTED (PR #2 pending) | `src/config/env-validation.ts`, `src/config/env.ts` | Static code review; CI result not yet available | Supports Supabase publishable key and legacy anon JWT; rejects unknown VITE_ variables and secret keys |
| Restore owner-only application gate | COMMITTED (PR #2 pending) | `20261218000003_owner_check_rpc.sql` | RPC and fail-closed route guard added; not applied or behaviorally tested | Hosted owner row is still absent; no owner has been configured |
| Operational foundation migration | COMMITTED (PR #2 pending) | `20261212000001_foundation.sql` | File is in the ordered migration directory; not applied or locally executed | Hosted migration provenance remains unknown |
| Secret redaction utilities and tests | COMMITTED (PR #2 pending) | `supabase/functions/_shared/secret-patterns.ts`, `redact.ts`, `src/utils/redact.test.ts` | GitHub Actions run #51 passed the unit-test step | Keep tests and implementation aligned |
| Frontend CI workflow | COMMITTED (PR #2 pending) | `.github/workflows/ci.yml` | GitHub Actions run #51 succeeded on commit `ad51861b897905e1c25b40fcbf44b2b4dcd4d400`: TypeScript typecheck, Node unit tests and production build all passed | Workflow now also runs the bundle secret scan; follow-up run will verify that added step |
| Local database migration/RLS runner | BLOCKED | — | No disposable local Supabase/Postgres run completed | Must be built and executed before hosted migration changes |
| Hosted foundation migration and owner-check RPC | BLOCKED | `20261212000001_foundation.sql`, `20261218000003_owner_check_rpc.sql` | No remote apply operation performed | Do not apply until remote migration history and schema provenance are reconciled |

**Current reconciliation commit:** `70bf705f425a6f208afc48301bcd7065371b2fb4` is the preceding reconciliation commit. The latest branch head also removes the orphan root-level foundation SQL copy; canonical SQL remains in the ordered migration directory.


| Remove orphan root-level foundation SQL duplicate | COMMITTED (PR #2 pending) | `20261212000001_foundation.sql` removed from repository root; canonical copy is `supabase/migrations/20261212000001_foundation.sql` | Git tree on reconciliation branch confirms root-level file is absent and ordered migration remains | Avoids ambiguity about the active migration path |
