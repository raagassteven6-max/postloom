# Postloom - Phase 0 implementation report

Date: 2026-12-12. Scope: repository foundation and technical readiness (Milestone 1 + feasibility-prototype preparation).

Status words: **COMPLETED** (built and tested as stated) / **PARTIALLY COMPLETED** / **BLOCKED** (cannot be done without something we do not have) / **NOT STARTED** / **REQUIRES USER DECISION**.

## 1. Environment this was built in (affects what could be tested)
- Brand-new empty workspace; no existing repository, no GitHub account linked.
- **Package installs were blocked** (no npm network access). Vite, supabase-js, react-router and `@types/react` were unavailable. React 19, TypeScript, esbuild and tsx were available offline.
- A real **PostgreSQL 16** server was available; the Supabase CLI, Docker, `pgmq` and `pg_cron` were not.
- No credentials for Supabase, Meta, Google, Gemini, Groq or Cloudflare.

## 2. Test results (what was actually run)
| Check | Result | Evidence / limits |
|---|---|---|
| Database tests (`npm run test:db`) | **118 PASS, 0 FAIL** | Migrations applied to a throwaway PostgreSQL 16; RLS tested as anon, non-owner, owner and service_role. Uses a stand-in for Supabase's `auth.uid()` / roles, **not** real Supabase |
| Unit tests (`npm test`) | **47 PASS, 0 FAIL** | env validation, route-guard decisions, redaction, bundle scanner library, scanner CLI (spawned as a real process) |
| Strict TypeScript, logic layer | **PASS** (exit 0) | 12 files: env, access, errors, redaction, patterns, scanner, tests. Run with the globally installed `tsc` and the project's strict flags |
| Strict TypeScript, React layer (`src/**/*.tsx`, `vite.config.ts`) | **BLOCKED** | `@types/react`, `react-router`, `@supabase/supabase-js`, `vite` not installable. Files were only **syntax-parsed** with esbuild (0 errors). Parsing is not type-checking |
| Application build (`vite build`) | **BLOCKED** | Vite not installable |
| Frontend bundle secret scan on a real bundle | **BLOCKED** | No bundle could be built. The scanner itself is tested on fixtures only |
| Rendered route-protection test (component level) | **NOT STARTED** | Needs vitest/jsdom/Testing Library (deliberately not added; see IMPLEMENTATION_PLAN). The guard's decision logic is tested; the React component wiring is not |
| Real Supabase Auth login | **BLOCKED** | No Supabase project |
| Queue (`pgmq`) / cron (`pg_cron`) behavior | **BLOCKED** | Extensions unavailable locally; not enabled in any migration on purpose |
| Any external API (Meta, Google, Gemini, Groq) | **BLOCKED** | No credentials; nothing was called |

Independent review: a separate agent reviewed the code adversarially. It found no way for a non-owner to read data, and reported 15 findings. Fixed: silent-pass scanner (high), incomplete secret key/format redaction (high/medium), missing job state machine (medium), over-broad service_role grants (medium - confirmed by my own new tests as an additional real bug), back-datable history, env allowlist and build-time enforcement, owner-check race on user switch, open-redirect, redaction of dates/binary/cycles, extension-limited scanning, shim `auth.uid()` fidelity, missing test coverage, repo `chmod`. Not fixed: nothing dismissed outright; the CSP is added report-only (untested) rather than enforced.

## 3. Deliverables
| # | Deliverable | Status | Notes |
|---|---|---|---|
| 1 | Functioning initial project foundation | **PARTIALLY COMPLETED** | Database + logic layers built and tested. React app written but never compiled or run (BLOCKED) |
| 2 | Clear repository structure | **COMPLETED** | Only directories with a purpose now exist; see README |
| 3 | Initial database migrations | **COMPLETED** | 4 migrations; applied cleanly and tested on PostgreSQL 16. Not yet applied to a real Supabase project |
| 4 | Authentication foundation | **PARTIALLY COMPLETED** | Code written: email+password only, no sign-up UI, owner check via RPC, fails closed. Untested against real Supabase; React files unchecked by compiler |
| 5 | RLS and security configuration | **COMPLETED** (local) | Tested as anon/stranger/owner/service_role on plain PostgreSQL. Real-Supabase verification is BLOCKED and should be repeated after setup |
| 6 | Shared job infrastructure | **COMPLETED** (database level) | Tables, state machine, history, idempotency key, checkpoint. No worker/queue wiring (BLOCKED, belongs to prototype S1-S4) |
| 7 | Audit-event foundation | **COMPLETED** (database level) | Append-only, redacted. No TypeScript helper for writing events yet (add with the first Edge Function) |
| 8 | Notification foundation | **COMPLETED** (database level) | Table, severities, dedupe key, owner read/mark-read. No UI yet |
| 9 | Environment variable documentation | **COMPLETED** | `.env.example`, docs/OPERATIONS.md |
| 10 | Updated technical documentation | **PARTIALLY COMPLETED** | 5 of 6 listed docs written. `docs/MASTER_BLUEPRINT.md` is only a pointer: the blueprint text still has to be copied in by the owner |
| 11 | Automated test results | **COMPLETED** | Section 2 |
| 12 | Remaining blockers and missing credentials | **COMPLETED** | Section 4 |
| 13 | Integration feasibility prototype plan | **COMPLETED** (plan only) | docs/FEASIBILITY_PLAN.md: 19 tests, all BLOCKED. Prototype itself **NOT STARTED** |
| 14 | Detailed implementation report | **COMPLETED** | This document |

## 4. Blockers, missing items, and decisions
**BLOCKED - needs something from the owner**
1. Network access for package installs (or run on a normal machine): `npm install`, then `npm run verify`. This one step unlocks the build, full type-check and bundle scan.
2. A Supabase project (and its plan) to apply migrations, create the owner user, and verify real Auth/RLS.
3. GitHub repository (not linked to this session).
4. Credentials/accounts for the feasibility prototype: Meta developer app + a Page you administer + a third-party post URL to test; Google Cloud OAuth client; Gemini and Groq API keys.
5. Cloudflare Pages project.

**REQUIRES USER DECISION**
1. Copy "Blueprint v1" into `docs/MASTER_BLUEPRINT.md` (not done to avoid transcription errors).
2. When to enforce the Content-Security-Policy (currently report-only; enforce after first deploy shows no violations).
3. Whether to add vitest + Testing Library now (component tests) or later (recommended: with the first complex screen).

**Known weaknesses to keep in mind**
- Package version ranges in `package.json` come from prior knowledge and are unverified; no lockfile exists. First `npm install` may require adjusting a range.
- Redaction is heuristic. A secret with an unfamiliar format under an innocent key name will not be caught.
- The Supabase `auth.uid()` stand-in copies Supabase's documented logic, but the real thing has not been exercised.
- `signOut({ scope: "local" })` fallback and the `react-router` v7 import style were written from memory of those libraries and are unverified.

## 5. Not started (by design)
All Page, content, import, AI, publishing, analytics tables and screens; OAuth token storage design (Milestone 2); Edge Functions; queues and cron; backups; the feasibility prototype itself.

## 6. Recommended next steps
1. Run `npm install && npm run verify` on a machine with network access; fix whatever surfaces in the React layer and commit `package-lock.json`.
2. Create the Supabase project, apply migrations, create the owner, sign in (docs/OPERATIONS.md).
3. Repeat the RLS checks against real Supabase (call `current_user_is_owner()` as owner and as a second test user).
4. Start the feasibility prototype with S1 (enable `pgmq`/`pg_cron`), then M1-M4, as credentials allow.


### First-party media library — implementation verification (2026-12-18)

Implementation is tracked in PR #6: https://github.com/raagassteven6-max/postloom/pull/6.

- Migration: `20261218000005_private_media_library.sql` creates the private `postloom-media` bucket, owner-scoped Storage object policies, and the `content_draft_media` association table.
- UI: `MediaLibrary.tsx` adds multi-file image/video upload, 100 MiB per-file validation, private signed previews, selection and deletion.
- Data compatibility: uploaded objects use existing `media_assets.storage_path` and metadata; externally hosted `external_url` assets remain supported and are not rewritten.
- Draft association: selected assets are stored per platform-specific draft and constrained to the same owner and listing.
- Database test: `20261218000005_private_media_library_checks.sql`.

**Verification status:** initial frontend CI found a malformed escaped newline in the new media asset TypeScript type. The declaration was corrected and a new CI run is required. No hosted migration, production merge, or production deployment is claimed by this record. Storage byte-level upload progress and resumable uploads are not included in this initial version; the interface reports active upload state and completion/error per file.


## 2026-12-18 — First-party Content Studio media library

PR #6 was merged to `main` at `bbf490327961397850a01e7946739f78e4063f3c`. The private `postloom-media` Supabase Storage bucket and owner-scoped policies are live; `content_draft_media` stores ordered, same-listing/same-owner asset selections. The uploader reuses existing `media_assets.storage_path` and metadata while preserving `external_url` records.

Verification: frontend CI run #127 and database CI run #27 both passed on the production commit. The database workflow replayed the complete migration chain from empty state, passed pgTAP, and passed 34 real local Auth/API checks, including Storage upload/read/delete and non-owner access denial. Hosted bucket privacy, file-size/MIME configuration, RLS and policy expressions were queried and verified. The production Vercel deployment is READY.


The media uploader was further refined to show byte-level percentage progress from XMLHttpRequest upload events. Typecheck, unit tests, production build, and bundle-secret scan passed on commit `5e2aaee6bf42af56655b87eee3a7ab77436778ff`; production deployment is READY.
