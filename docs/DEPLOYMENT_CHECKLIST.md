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

This section supersedes earlier Phase 0 status notes above where they describe the pre-reconciliation repository tree. PR #2 has since merged into `main` as merge commit `d58c44ad13d141a83eafd4e83e79b71216736bbb`; this historical section is retained for audit context. The verification update below is authoritative for current status.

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


## Post-merge migration verification — 2026-12-18 (Asia/Manila)

### Git state

| Check | Status | Evidence |
|---|---|---|
| PR #2 merged | VERIFIED | GitHub PR #2 is closed with `merged=true`; merge commit `d58c44ad13d141a83eafd4e83e79b71216736bbb` |
| Current main | VERIFIED | `main` points to `d58c44ad13d141a83eafd4e83e79b71216736bbb`; merge parents `c6693c87164536d6e88ea7581634de428d387cb8` and `22f27c60a9723a0622b60e9a2b182efdc4a5099b`; GitHub reports signed commit verified |
| Ordered migration files | VERIFIED (inventory only) | `supabase/migrations/`: `20261212000001_foundation.sql`, `20261218000001_initial_listings.sql`, `20261218000002_tighten_source_media_urls.sql`, `20261218000003_owner_check_rpc.sql` |
| Existing structural SQL test | COMMITTED, NOT EXECUTED | `supabase/tests/20261218000001_initial_listings_checks.sql`; this is a post-migration structural check, not a behavioral RLS test or migration runner |

### Hosted Postloom read-only observations

Target: Supabase project ref `dcylqlkugksqvxsexcmk`. Only metadata/catalog SELECTs and Supabase read operations were used. No hosted DDL, DML, Auth configuration, Storage mutation, deployment, or migration apply was performed.

| Check | Status | Evidence |
|---|---|---|
| Hosted migration ledger | VERIFIED (read-only) | Exactly four versions listed: `20261212000001 foundation`, `20261218000001 initial_listings`, `20261218000002 tighten_source_media_urls`, `20261218000003 owner_check_rpc` |
| Public application tables | VERIFIED (structural observation) | Nine tables observed: `app_owner`, `audit_events`, `integration_configs`, `job_events`, `jobs`, `listings`, `media_assets`, `notifications`, `source_posts`; RLS enabled on all nine |
| Domain policies | VERIFIED (catalog only) | Owner-scoped ALL policies observed on listings, source_posts and media_assets; all require both UID match and `private.is_app_owner()` |
| Operational policies | VERIFIED (catalog only) | Owner SELECT policies observed for jobs, job_events, audit_events, notifications and integration_configs; notification read-marker UPDATE policy observed |
| Grants | VERIFIED (catalog only) | No table-level anon grants observed; authenticated gets domain CRUD and scoped operational reads; service_role gets server-side operational writes; integration_configs table-level service_role access only, authenticated access is column-scoped per migration |
| Owner bootstrap | BLOCKED | `public.app_owner` row count is 0. Owner identity is not configured; do not insert an owner without explicit identity confirmation |
| Owner status RPC | VERIFIED (catalog only) | `public.is_current_app_owner()` exists, SECURITY DEFINER, executable by authenticated and not anon |
| URL constraints | VERIFIED (catalog only) | Live source_posts and media_assets constraints contain the HTTP(S)-only regex introduced by migration 0002 |
| Storage | NOT APPLICABLE TO CURRENT MIGRATION CHAIN | No storage bucket rows observed; these migrations do not create a bucket or Storage policies |
| Hosted migration provenance | BLOCKED / AMBIGUOUS | Ledger and schema match the intended four-version chain structurally, but the hosted migration records do not prove who applied each migration or whether the repository SQL bytes were the exact applied bytes |

### Local execution gate

| Check | Status | Evidence |
|---|---|---|
| Disposable PostgreSQL/Supabase runtime | BLOCKED | Execution environment has Node.js `v22.16.0` and npm; `psql`, `postgres`, Docker and Supabase CLI are absent |
| Repository checkout | BLOCKED | `git clone https://github.com/raagassteven6-max/postloom.git /tmp/postloom` failed with exit code 128: DNS resolution for github.com unavailable |
| Full ordered migration replay | NOT RUN | No local PostgreSQL engine is available; do not claim migration success |
| Migration-by-migration SQL result | NOT RUN | No migration was executed locally |
| Two-identity owner/stranger/anon behavioral RLS test | NOT RUN | Requires local Supabase Auth/Postgres runtime and seeded disposable users |
| Constraint, trigger, FK and function runtime tests | NOT RUN | Catalog inspection is not a substitute for executing the migration chain |
| Existing Node suite / CI | NOT RUN IN THIS VERIFICATION RUN | No dependency install or CI rerun was performed here; prior CI evidence in the historical section is separate and does not cover SQL migration behavior |

### Exact next safe step

Provision a disposable local Supabase stack (or PostgreSQL instance with compatible `auth` schema, `auth.uid()`, roles and extensions) in an environment with repository access. Run all four migration files from an empty database in filename order, then run the structural SQL checks and add behavioral tests using two disposable Auth identities plus anon. Capture exact versions, commands, exit codes and output. Only after that compare local catalog output with the hosted read-only snapshot and resolve the hosted migration provenance. Do not run `supabase db push` or otherwise mutate hosted Postloom as part of this gate.

**Verification conclusion:** PR #2 is merged. The hosted ledger and current schema are structurally consistent with the four-file repository chain, and hosted RLS/grants/owner bootstrap were inspected read-only. The complete local migration chain and behavioral RLS security tests remain BLOCKED by the absence of a local database runtime and unavailable GitHub network access in this execution environment. No database migration is marked VERIFIED.


## Disposable Neon migration and security verification — 2026-12-18 (Asia/Manila)

This section supersedes the earlier local-execution BLOCKED statements above for the disposable Neon run only. It does **not** change the hosted Supabase Postloom deployment status.

### Isolated test environment

| Item | Evidence |
|---|---|
| Neon project | `postloom-migration-test` |
| Project ID | `quiet-bread-52886941` |
| Branch | `main` (`br-spring-tree-biuptite`) |
| Database / role | `neondb` / `postloom_test` |
| PostgreSQL | `17.12` |
| Region / plan | AWS Singapore / Free organization |
| Isolation | New project created specifically for Postloom; `nodus-sql-lab` was not modified |
| Starting state | New branch had no application tables, no `auth` schema and no `pgcrypto` extension; only Neon system/default objects existed |
| Supabase compatibility shim | Created disposable `anon`, `authenticated`, `service_role`, `postgres` roles, minimal `auth.users`, and `auth.uid()` backed by `request.jwt.claim.sub` |
| Migration ledger | Test-only `supabase_migrations.schema_migrations` table seeded with the four repository versions; this is **not** proof of a Supabase CLI migration-engine run |

### Migration replay results

The exact SQL source files were fetched from GitHub `main` and their statements were executed in order as individual SQL statements through the Neon SQL connection. The statements were manually separated from the fetched source because this run did not have a local checkout/psql/Supabase CLI. All statements in each group returned successfully.

| Order | Migration | Result | Rerun result |
|---:|---|---|---|
| 1 | `20261212000001_foundation.sql` | PASS — 41 statements accepted, including extension, helper, five operational tables, indexes, triggers, RLS, grants and policies | NOT RERUN — creates non-idempotent tables/indexes/triggers/policies |
| 2 | `20261218000001_initial_listings.sql` | PASS — 32 statements accepted, including private schema/helpers, owner lock, three domain tables, constraints, indexes, triggers, grants and policies | NOT RERUN — creates non-idempotent tables/indexes/triggers/policies |
| 3 | `20261218000002_tighten_source_media_urls.sql` | PASS — four constraint drop/add statements accepted | PASS — same four statements rerun successfully |
| 4 | `20261218000003_owner_check_rpc.sql` | PASS — function replace/revoke/grant accepted | PASS — repeated replace/revoke/grant succeeded |

**Execution limitation:** these were SQL statements replayed against a clean Neon database, not an invocation of `supabase db reset` or the Supabase CLI migration runner. The version ledger was seeded by the test operator, not generated by Supabase CLI. Do not describe this as a native Supabase migration-runner pass.

### Structural and runtime checks actually performed

| Check | Status | Evidence |
|---|---|---|
| Structural SQL test from `20261218000001_initial_listings_checks.sql` | PASS | Its DO-block ran on Neon without exception |
| Nine public tables | PASS | Catalog query returned all nine expected tables |
| RLS enabled | PASS | `relrowsecurity=true` on all nine public application tables |
| Constraints / FKs | PASS (catalog + selected negative tests) | 60 constraints enumerated; composite listing-owner FK rejection tested |
| Indexes | PASS (catalog) | Per-table index counts enumerated; expected primary and supporting indexes present |
| Triggers | PASS (catalog + one update) | Five updated-at triggers observed; listing update returned a new `updated_at` |
| Owner RPC | PASS | `public.is_current_app_owner()` returned true for owner JWT subject and false for stranger |
| Owner CRUD | PASS (create/read/update) | Owner inserted listing, source post and media asset; read own listing; updated listing |
| Stranger domain isolation | PASS (read + insert denial) | Stranger saw zero owner listings; attempted listing INSERT failed with SQLSTATE 42501 |
| Anonymous denial | PASS | `SET ROLE anon` SELECT failed with SQLSTATE 42501 / permission denied |
| Direct app_owner read | PASS (denied) | Authenticated direct read failed with SQLSTATE 42501 |
| Cross-owner relation | PASS (denied) | Source post referencing a listing owned by the other identity failed composite FK `source_posts_listing_owner_fk`, SQLSTATE 23503 |
| URL checks | PASS (negative tests) | `javascript:` source URL and `file:` media URL rejected with SQLSTATE 23514 |
| Media location requirement | PASS (negative test) | Media insert with neither storage path nor external URL rejected with SQLSTATE 23514 |
| Operational owner scoping | PASS (read) | Owner and stranger each saw only their own jobs, job events, audit events, notifications and integration config rows |
| Notification read marker | PASS | Authenticated owner updated `read_at`; update succeeded |
| Integration secret-column protection | PASS (denied) | Authenticated SELECT of `integration_configs.config` failed with SQLSTATE 42501 |
| Notification column grant | PASS (denied) | Authenticated UPDATE of `notifications.title` failed with SQLSTATE 42501 |
| Storage | NOT APPLICABLE | These migrations define no Storage bucket or Storage policies; Neon object storage was not provisioned |
| Full Supabase Auth integration | NOT TESTED | Neon used a minimal Auth-compatible shim; no GoTrue/Auth server or Supabase JWT validation was involved |
| Service-role behavior | NOT TESTED behaviorally | Role and grants exist in the disposable database; bypass-RLS server behavior was not exercised end-to-end |
| Delete behavior / all negative constraints | PARTIAL | Not every CHECK, UNIQUE, FK delete action or trigger was exercised |

### Test identities and data

Disposable identities only:
- Owner: `11111111-1111-4111-8111-111111111111`
- Stranger: `22222222-2222-4222-8222-222222222222`

The test owner row and fixtures exist only in the isolated Neon branch. No owner was inserted into hosted Supabase Postloom.

### Repository test artifact

| File | Status | Commit |
|---|---|---|
| `supabase/tests/20261218000002_owner_rls_behavior.sql` | COMMITTED | `d29b34bd14cdc22755a3687c8eaf049a783f0bcd` (latest corrected test-script commit) |

The script is intended for a disposable Supabase-compatible PostgreSQL database with two pre-created Auth users and a configured test owner. It uses a transaction and rolls fixtures back. It has been committed but has **not** been executed with psql; the equivalent core owner/stranger/anon cases were exercised directly through Neon SQL calls.

### Remaining gates

1. Run the repository migration files with the actual Supabase CLI migration runner against a clean Supabase local stack (including real Supabase Auth roles/functions).
2. Execute the committed behavioral SQL script using psql and real disposable Supabase Auth identities; extend coverage to service_role, delete restrictions, all constraints, and timestamp triggers.
3. Verify the hosted migration provenance with the operator/deployment history. The hosted Supabase project remains read-only in this work.
4. Keep hosted migration, Auth, Storage, Edge Function and deployment actions blocked pending separate explicit confirmation.

**Conclusion:** the complete four-migration SQL definition was replayed statement-by-statement on isolated Neon PostgreSQL 17.12, and meaningful structural and behavioral RLS tests passed against a minimal Supabase-compatible Auth shim. This is strong disposable-Postgres evidence, but not a native Supabase CLI/Auth integration pass. Hosted Supabase Postloom was not modified.


## Native Supabase CLI/Auth verification setup — 2026-12-18

This section records the real Supabase CLI/Auth verification harness added after the isolated Neon PostgreSQL run. It does not change the hosted Postloom Supabase project.

### Files added or updated

| File | Purpose |
|---|---|
| `supabase/config.toml` | Reproducible local Supabase configuration; Auth enabled, email confirmation disabled for test-only accounts, PostgreSQL 17 |
| `supabase/tests/20261218000001_initial_listings_checks.sql` | 20 pgTAP structural, RLS, privilege and integrity assertions |
| `supabase/tests/20261218000002_owner_rls_behavior.sql` | 9 pgTAP owner/stranger and cross-owner database assertions using Supabase `auth.uid()` |
| `scripts/test-local-auth.mjs` | Creates two temporary users through local GoTrue Admin API, signs both in with password flow, tests real JWTs through PostgREST, exercises owner RPC, CRUD, anonymous denial and composite-FK isolation |
| `.github/workflows/postloom-supabase-tests.yml` | GitHub Actions workflow: pinned Supabase CLI 3.4.0, local-only stack, migration reset, pgTAP, and real Auth/API tests |

The workflow intentionally excludes unneeded local services (Realtime, Storage, Studio, Edge Runtime, and analytics) to keep the test stack small. It has no Supabase access token, project reference, or remote database URL configured. The hosted Postloom Supabase project cannot be selected by these workflow commands.

### CI observations

| Item | State |
|---|---|
| Supabase CLI 3.4.0 installation | PASS |
| `supabase config validate` | PASS — GitHub Actions confirmed `supabase/config.toml` is valid |
| First attempt using `--runtime native` | FAILED before startup — CLI requires experimental stack mode for that flag |
| Runtime approach | Corrected to standard Docker-backed local stack on GitHub-hosted runner |
| Full migration reset | PENDING CI result |
| pgTAP test suite | PENDING CI result |
| Local GoTrue create/sign-in and PostgREST JWT/RLS checks | PENDING CI result |

The active verification workflow is [run 50191294345](https://github.com/raagassteven6-max/postloom/actions/runs/50191294345), on commit `a14edb315a45eab7978715e482aea86870b25c19`. The previous run was still being cleaned up when this entry was written. Do not mark the native Supabase migration/Auth gate as passed until a completed successful workflow run is inspected.

### Scope and safety

- The CLI workflow uses a local-only Supabase stack and runs `db reset` locally.
- The Auth test creates disposable local users only; it does not call the hosted Supabase Auth API.
- No hosted migrations, owner bootstrap, Auth configuration, Storage configuration, or Edge Function deployment were performed.
- The local test script uses PostgreSQL credentials exported from the local CLI status output; these values are masked in GitHub Actions logs.


## Native Supabase CLI/Auth verification — successful — 2026-12-18 (Asia/Manila)

This section is the authoritative update for the local migration/Auth verification gate. It supersedes the earlier **PENDING CI result** statements in the previous “Native Supabase CLI/Auth verification setup” section and the old “Exact next safe step” statement that local Supabase CLI execution was still blocked. Those entries are retained as historical snapshots.

### Successful GitHub Actions run

| Check | Status | Evidence |
|---|---|---|
| Workflow | VERIFIED (local CI) | [GitHub Actions run #11](https://github.com/raagassteven6-max/postloom/actions/runs/50192503976) |
| Commit under test | VERIFIED | `e5a63abc4b12ec36e920862804a9c065fb1ce57e` |
| Supabase CLI 3.4.0 installation and config validation | PASS | Workflow step 4 |
| Minimal local Supabase Auth/PostgREST stack startup | PASS | Workflow step 5 |
| Complete four-migration replay from an empty database | PASS | Workflow step 6, `supabase db reset --yes` |
| pgTAP structural and database RLS tests | PASS | Workflow step 7; 20 + 9 = 29 assertions |
| Local-only connection environment export | PASS | Workflow step 8 |
| PostgreSQL client setup | PASS | Workflow step 9 |
| Real local GoTrue/Auth, JWT, PostgREST and ownership integration | PASS | Workflow step 10; 14 checks |
| Disposable local stack shutdown | PASS | Workflow step 11 |

The 14 Auth/API checks confirmed: two distinct local users can be created and sign in; the owner and stranger receive the expected owner-RPC results; the owner can create a listing, source post and media asset; the stranger cannot read, insert or update the owner's listing; anonymous listing access is denied; the owner cannot directly read `app_owner`; and the composite foreign key rejects cross-owner source/listing attachment.

### Related frontend CI

The same push also passed [Postloom CI run #79](https://github.com/raagassteven6-max/postloom/actions/runs/50192503784): dependency installation, TypeScript typecheck, unit tests, production build and production-bundle secret scan.

### Scope and limits

- These are successful **disposable local CI** results, not a hosted deployment.
- The workflow excludes Storage, Realtime, Studio, Edge Runtime and analytics. Storage upload/policy behavior remains untested and no Storage bucket is claimed to exist.
- The workflow uses no hosted project reference, remote database URL or Supabase access token.
- Hosted Supabase Postloom project `dcylqlkugksqvxsexcmk` remains read-only in this work. No remote migration, owner bootstrap, Auth/Storage configuration, Edge Function deployment or production mutation was performed.
- Hosted migration provenance remains a separate unresolved question: a successful local replay proves the repository chain works, not who applied the hosted migrations or whether the hosted bytes are identical.

### Next implementation gate

1. Reconcile the current app shell and database domain model against the original Master Blueprint v1; do not invent missing requirements.
2. Correct any remaining repository/documentation drift and run the frontend plus database CI gates after code changes.
3. Implement the first end-to-end vertical slice: manual listing intake, source-post provenance, media reference/rights metadata, and duplicate-candidate review. Keep uncertain matches for human review and do not silently merge.
4. Add only the schema and UI needed for that slice, with migration tests and owner/stranger/anonymous coverage.
5. Keep hosted Supabase operations read-only until a separate explicit deployment authorization and migration-provenance review.

**Verification conclusion:** the four-migration repository chain, 29 pgTAP assertions, and 14 real local Auth/API integration checks passed in GitHub Actions run #11. The frontend CI workflow also passed in run #79. This does not mark hosted Postloom as deployed or verified.


## Listing Intake implementation — 2026-12-18 (Asia/Manila)

| Deliverable | Status | Commit | Verification |
|---|---|---|---|
| Supabase-backed Listing Intake page | COMMITTED | `c2eefbca6f2ded1b4e28e9be0ad83e23a1e922b9` — `src/modules/listings/ListingIntakePage.tsx` | Reads listings under existing RLS; supports create/edit and displays selected listing details |
| Listing Intake route | COMMITTED | `012f1d64d97dff154d5a25d30c9219c043249f12` — `src/app/routes.tsx` | `/imports` now renders ListingIntakePage instead of placeholder |
| Listing Intake responsive styling | COMMITTED | `4ab9e471c71c657b6bc2591078be4e96ca4a3cfb` — `src/index.css` | Included in successful production build |
| Source-post URL capture | COMMITTED | Same Listing Intake module | Inserts source URL and optional author against selected listing |
| Media URL capture | COMMITTED | Same Listing Intake module | Inserts image/video/document/other URL against selected listing |
| Frontend CI | VERIFIED | [Run #84](https://github.com/raagassteven6-max/postloom/actions/runs/50193541711) | Dependency install, TypeScript typecheck, unit tests, production build, and bundle secret scan all passed |

**Verification boundary:** CI confirms compilation, existing unit tests, production build and bundle scan. The local Supabase/Auth workflow separately verifies database migration and API security. A browser-driven UI test against a live local stack has not yet been added. No hosted Supabase project was modified; the hosted project remains read-only.

**Next implementation:** make the dashboard show real listing counts and recent activity, then improve the intake workflow based on actual use. Keep scope focused; do not block on blueprint retrieval, media-origin classification, or duplicate-listing detection.


## Live dashboard implementation — 2026-12-18 (Asia/Manila)

| Deliverable | Status | Commit | Verification |
|---|---|---|---|
| Dashboard live listing/source/media counts | COMMITTED | `dbbaae1c3ae2f5a7d03b86d182cd83bea65b9616` — `src/modules/dashboard/DashboardPage.tsx` | Uses authenticated Supabase count queries under existing RLS |
| Dashboard recent listings | COMMITTED | Same module | Queries the five most recently updated listings |
| Dashboard styling | COMMITTED | `dc354b8b2e468e2b896cdbb441e22f765ba47c48` — `src/index.css` | Responsive layout included in production build |
| Dashboard + Listing Intake frontend CI | VERIFIED | [Run #88](https://github.com/raagassteven6-max/postloom/actions/runs/50193698550) | Dependency install, TypeScript typecheck, unit tests, production build and bundle secret scan all passed |

**Current frontend implementation:** Dashboard and Listing Intake are connected to the existing Supabase schema. Other navigation destinations remain placeholders. CI has not performed browser automation against a running frontend. The hosted Postloom owner row was previously observed empty; no hosted owner bootstrap or other hosted mutation has been performed, so hosted sign-in authorization still requires that separate setup.


## Listing workflow controls — 2026-12-18 (Asia/Manila)

| Deliverable | Status | Commit | Verification |
|---|---|---|---|
| Search listings by title and location | COMMITTED | `ba71702d012b006835a9831e8693529c217355f7` — `src/modules/listings/ListingIntakePage.tsx` | Included in successful CI run #92 |
| Update listing workflow status | COMMITTED | `258c2f9d4ecbc4b46b8d915851d80dbea4f29d4f` — `src/modules/listings/ListingIntakePage.tsx` | Uses existing allowed states: new, reviewing, ready, archived |
| Search/status control styling | COMMITTED | `502eda01dce85e4e4c5acab1a9df6a253fcc09fc` — `src/index.css` | Included in successful production build |
| Latest frontend CI | VERIFIED | [Run #92](https://github.com/raagassteven6-max/postloom/actions/runs/50193870290) | TypeScript typecheck, unit tests, production build and bundle secret scan all passed |

The implemented first workflow now covers listing create/edit, list/search, workflow status, source-post URL attachment, media URL attachment, and a live dashboard. Browser-driven interaction tests and hosted app authorization setup remain separate tasks. Hosted Supabase was not modified.


## Content Studio implementation — 2026-12-18 (Asia/Manila)

This is the current implementation record for the Content Studio vertical slice. It supersedes earlier Phase 3 rows that described drafting and approval as wholly planned. It does not represent a hosted deployment.

| Deliverable | Status | File / migration | Verification |
|---|---|---|---|
| Owner-scoped content draft storage | COMMITTED | `supabase/migrations/20261218000004_content_drafts.sql` | Adds platform, title, caption, workflow status, approval timestamp, listing-owner FK, updated-at trigger, owner-only RLS and authenticated grants |
| Draft schema/security checks | VERIFIED (local CI) | `supabase/tests/20261218000003_content_drafts_checks.sql` | 8 pgTAP assertions passed in [Supabase workflow run #15](https://github.com/raagassteven6-max/postloom/actions/runs/50197614496) |
| Content Studio UI | COMMITTED | `src/modules/content/ContentStudioPage.tsx` | Saved-listing selection; Facebook/Instagram caption starter using stored listing facts; editable caption/title; saved draft list; draft, in-review, approved and archived states |
| Content Studio route | VERIFIED (frontend CI) | `src/app/routes.tsx` | `/studio` renders ContentStudioPage; included in [frontend run #103](https://github.com/raagassteven6-max/postloom/actions/runs/50197658120) |
| Content Studio responsive styling | VERIFIED (frontend CI) | `src/index.css` | Editor, platform selection, draft list and narrow-screen layout compiled in [frontend run #103](https://github.com/raagassteven6-max/postloom/actions/runs/50197658120) |
| Authenticated API coverage | VERIFIED (local CI) | `scripts/test-local-auth.mjs` | 24 real GoTrue/JWT/PostgREST integration checks passed, including owner draft create/edit/approve/read and stranger read/create/update denial; [run #16](https://github.com/raagassteven6-max/postloom/actions/runs/50198044665) |
| README | COMMITTED | `README.md` | Documents current Content Studio behavior and publishing boundary |

### Design boundaries

- Caption preparation is deterministic and uses only saved listing fields; it does not call an AI provider or invent missing facts.
- Platform selection supports Facebook and Instagram caption variants.
- Approval is a database workflow state, not a publish command.
- No Page connection, Meta token, publishing adapter, scheduler, job queue, or publication-history table is introduced in this phase.
- The approval timestamp is required exactly when status is `approved`; changing away from approved clears it.
- Hosted Supabase remains READ-ONLY. Migration `20261218000004` is committed but has not been applied remotely. No deployment was performed.
- Historical Blueprint retrieval is not a blocker; implementation follows the existing repository and verified scope.

### Prior database verification inspected before this implementation

The previous database workflow run [#12](https://github.com/raagassteven6-max/postloom/actions/runs/50194040473) completed successfully. Its single job `Migrations, pgTAP, and real Auth/API` passed all steps: Supabase CLI validation, local stack startup, full four-migration replay, 29 pgTAP assertions, local environment export, PostgreSQL client setup, 18 real GoTrue/JWT/PostgREST checks, and local stack shutdown. The log explicitly reports `Supabase local Auth/API integration: 18 checks passed.` This is local disposable CI evidence only, not hosted verification.

### Content Studio CI

| Gate | State |
|---|---|
| Content Studio migration replay and new pgTAP suite | VERIFIED — PASS |
| Owner/stranger draft API integration | VERIFIED — PASS |
| Frontend typecheck, unit tests, production build and bundle secret scan | VERIFIED — PASS |

Verified CI evidence: database workflow [run #16](https://github.com/raagassteven6-max/postloom/actions/runs/50198044665) on commit `234b4a5bb039559c4439b8f6713af350fc3acb4c`; frontend workflow [run #105](https://github.com/raagassteven6-max/postloom/actions/runs/50198044618) on the same commit. Run #16 successfully replayed all five migrations from an empty local database, passed all 37 pgTAP assertions (20 + 9 + 8), completed all 24 local Auth/API checks—including stranger draft read, create and update denial—and shut down the disposable stack. Run #105 passed TypeScript typecheck, unit tests, production build, and bundle secret scan.

**Hosted environment conclusion:** no hosted Supabase changes or deployment occurred in this implementation.


### Verified Content Studio CI results

| Workflow | Commit | Result |
|---|---|---|
| [Supabase local verification run #16](https://github.com/raagassteven6-max/postloom/actions/runs/50198044665) | `234b4a5bb039559c4439b8f6713af350fc3acb4c` | PASS — five migrations replayed from empty local state; 37 pgTAP assertions; 24 real local Auth/JWT/PostgREST checks; stranger draft read/create/update blocked; disposable stack stopped |
| [Frontend CI run #105](https://github.com/raagassteven6-max/postloom/actions/runs/50198044618) | `234b4a5bb039559c4439b8f6713af350fc3acb4c` | PASS — dependency install, TypeScript typecheck, unit tests, production build and bundle secret scan |

The Content Studio feature is now **VERIFIED in disposable local CI**. This is not a hosted deployment or browser-driven end-to-end test. Hosted Supabase remains read-only.


### Final Content Studio verification addendum — 2026-12-18 (Asia/Manila)

The final verification run extended the Auth/API integration to prove that a non-owner cannot create or update another user's draft, in addition to being unable to read it.

- Database workflow [run #16](https://github.com/raagassteven6-max/postloom/actions/runs/50198044665), commit `234b4a5bb039559c4439b8f6713af350fc3acb4c`: **PASS**. All five migrations replayed from an empty local Supabase database; all 37 pgTAP assertions passed; all 24 GoTrue/JWT/PostgREST checks passed; disposable local services shut down.
- Frontend workflow [run #105](https://github.com/raagassteven6-max/postloom/actions/runs/50198044618), same commit: **PASS**. Dependency installation, TypeScript typecheck, unit tests, production build and bundle secret scan all succeeded.

The Content Studio implementation and its owner-only database behavior are verified in local CI. Hosted Supabase remains untouched; no migration was applied remotely and no deployment was performed.


### First-party media library — implementation verification (2026-12-18)

Implementation is tracked in PR #6: https://github.com/raagassteven6-max/postloom/pull/6.

- Migration: `20261218000005_private_media_library.sql` creates the private `postloom-media` bucket, owner-scoped Storage object policies, and the `content_draft_media` association table.
- UI: `MediaLibrary.tsx` adds multi-file image/video upload, 100 MiB per-file validation, private signed previews, selection and deletion.
- Data compatibility: uploaded objects use existing `media_assets.storage_path` and metadata; externally hosted `external_url` assets remain supported and are not rewritten.
- Draft association: selected assets are stored per platform-specific draft and constrained to the same owner and listing.
- Database test: `20261218000005_private_media_library_checks.sql`.

**Verification status:** initial frontend CI found a malformed escaped newline in the new media asset TypeScript type. The declaration was corrected and a new CI run is required. No hosted migration, production merge, or production deployment is claimed by this record. Storage byte-level upload progress and resumable uploads are not included in this initial version; the interface reports active upload state and completion/error per file.


### First-party media library — final deployment record (2026-12-18)

- PR #6 merged: https://github.com/raagassteven6-max/postloom/pull/6; production commit `bbf490327961397850a01e7946739f78e4063f3c`.
- Production Vercel deployment: READY — https://postloom-n8ry23u6f-raagassteven6-9951s-projects.vercel.app.
- Hosted Supabase migration `20261218000005_private_media_library` applied and migration history reconciled to the repository's exact version.
- Hosted bucket `postloom-media` verified private, 100 MiB maximum, allowed image/video MIME types; four object policies enforce authenticated app-owner and owner-prefixed object keys.
- `content_draft_media` exists with RLS enabled and owner-only policy. Existing external media URLs remain intact.
- Frontend CI [run #127](https://github.com/raagassteven6-max/postloom/actions/runs/50306324231): PASS — typecheck, unit tests, production build and bundle-secret scan.
- Database CI [run #27](https://github.com/raagassteven6-max/postloom/actions/runs/50306324350): PASS — full migration replay, pgTAP suites, and 34 Auth/API checks. The integration checks exercised actual Storage API upload, owner read, non-owner upload/read denial, delete, and media/draft association cleanup.


### Upload progress refinement — 2026-12-18

The media uploader now uses XMLHttpRequest upload progress events and displays the actual transferred-byte percentage per file. Production build and frontend CI passed on commit `5e2aaee6bf42af56655b87eee3a7ab77436778ff`; production Vercel deployment is READY.
