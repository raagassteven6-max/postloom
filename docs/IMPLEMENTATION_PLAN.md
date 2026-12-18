# Implementation plan

## Milestones (from blueprint section 18)
| # | Milestone | Status after Phase 0 |
|---|---|---|
| 1 | Foundation | **Partially complete** - code and database layer built and tested locally; hosted setup (GitHub, Supabase project, Cloudflare Pages) and several test categories still pending. Details: IMPLEMENTATION_REPORT.md |
| - | Integration feasibility prototype | Plan written; **not started** (needs credentials) |
| 2-9 | Page Management ... Full integration test | Not started |

## Dependency decisions
| Dependency | Why | Notes |
|---|---|---|
| react, react-dom | Required by stack | |
| @supabase/supabase-js | Official client; manages session persistence and refresh | |
| react-router (v7) | Routing + protected routes | |
| vite, @vitejs/plugin-react, typescript | Required by stack | |
| tsx | Runs TypeScript tests and the bundle scanner under Node | Chosen so pure logic is testable with Node's built-in test runner |
| @types/node, @types/react, @types/react-dom | Type definitions | |

**Version ranges are unverified.** They were written from prior knowledge with no network access to
check the current registry, and no lockfile exists. The first `npm install` will resolve real versions;
commit the resulting `package-lock.json` and fix any range that fails to resolve.

### Deliberately not added
- **Styling framework / component library:** plain CSS variables are enough for the shell. Revisit when real forms and tables arrive (Milestone 2-3).
- **State management library:** React context + local state suffice. Revisit if server-state caching becomes a real problem.
- **Validation library (e.g. zod):** the only validated input is the environment (about 80 lines by hand). Revisit with the first complex form (Milestone 2/3).
- **Charting:** no charts until Milestone 7.
- **vitest / jsdom / Testing Library:** replaced for now by Node's built-in test runner + `tsx` (fewer dependencies, and it runs where packages cannot be installed). Component-level tests (rendered route guard) are therefore **not written**; the guard's decision logic is a pure function that is tested. Add vitest + Testing Library when UI complexity justifies it.

## Deviations from the blueprint / assignment
1. Name: **Postloom** replaces "Facebook Content Manager" (repo name, Drive root `Postloom/`).
2. Test tooling: see above (vitest not adopted yet).
3. Owner lock table (`app_owner`) is an addition for defense-in-depth; it does not change the approved architecture.

## Next steps (in order)
1. Owner: create GitHub repo, Supabase project, apply migrations, create the owner user (docs/OPERATIONS.md).
2. Run `npm install` and `npm run verify` on a networked machine; fix anything the offline environment could not catch (see report: BLOCKED items).
3. Prove `pgmq` + `pg_cron` on the real Supabase project (first prototype step).
4. Run the integration feasibility prototype (docs/FEASIBILITY_PLAN.md), then update the blueprint with observed results.
5. Milestone 2.


## Current implementation addendum — 2026-12-18

The existing listing, source-post and content-draft workflows are implemented in the current repository. PR #6 adds the first-party private media library as the next vertical slice. See `docs/MEDIA_LIBRARY.md` and `docs/DEPLOYMENT_CHECKLIST.md` for its scope and verification gate. Do not treat the historical Phase 0 next-step list above as the current application status.
