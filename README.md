# Postloom

Private, single-owner Facebook-first property-listing content workflow.

The prototype includes listing intake, source-post/media references, a live dashboard, and a Content Studio for platform-specific caption preparation, draft editing, and approval. External Page publishing, analytics and inquiries remain staged milestones.

## Stack

React 19 · TypeScript · Vite 7 · React Router 7 · Supabase (Postgres/Auth/Edge Functions) · Cloudflare Pages.

## Local setup

1. Use Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (or legacy anon key), and `VITE_APP_ENV=development`.
5. Run `npm run dev`.

Do not put service-role keys, Meta tokens, or AI-provider credentials in frontend environment variables.

## Commands

- `npm run dev` — local Vite server
- `npm run typecheck` — strict TypeScript check
- `npm test` — Node-based unit tests
- `npm run build` — typecheck and production build
- `npm run scan:bundle` — inspect generated bundle for accidental secret patterns
- `npm run verify` — frontend verification suite (does not apply database migrations)

Database migrations live in `supabase/migrations/`. The Dashboard shows live listing/source/media counts and recent properties. Listing Intake at `/imports` supports creating/editing/searching property listings, changing workflow status, attaching source-post URLs, and adding media links. Content Studio at `/studio` selects a saved listing, prepares Facebook/Instagram caption starters from stored facts, saves/edits drafts, and tracks draft/review/approval/archive status. It does not publish or schedule posts. The GitHub Actions workflow `.github/workflows/postloom-supabase-tests.yml` starts a disposable local Supabase stack, replays the complete migration chain from an empty database, runs pgTAP structural/RLS assertions, and exercises real local GoTrue Auth and PostgREST ownership behavior. It does not connect to or modify hosted Postloom.

## Layout

- `src/` — active React application source
- `supabase/migrations/` — ordered database migrations
- `supabase/functions/` — trusted Edge Functions and shared server helpers
- `supabase/tests/` — automated pgTAP database verification
- `scripts/test-local-auth.mjs` — disposable local Auth/JWT/PostgREST integration checks
- `docs/` — architecture, roadmap and operations records
- Root-level legacy UI/config copies are retained temporarily for auditability; the active Vite entry point is `src/main.tsx`. The orphan root-level foundation SQL has been removed from this branch; the canonical migration is under `supabase/migrations/`. Remove remaining duplicates only after confirming no deployment or external workflow depends on them.

## Security invariants

- Browser code uses only a recognisably public Supabase publishable/anon key.
- Service-role keys and provider credentials stay server-side.
- Every application table has RLS and explicit grants in its migration.
- Operational job/event/audit writes are server-side; audit/event history is append-only.
- Integration configuration secrets are not browser-readable.
- The application shell checks the registered owner through a narrow RPC; table RLS remains the data security boundary.
- External publishing requires explicit human approval.

## Specification status

`docs/MASTER_BLUEPRINT.md` remains a reference pointer. Implementation proceeds against the verified repository scope; missing historical specification material is not a development blocker.

## Hosting

The production frontend is deployed on Cloudflare Pages from the `main` branch. Build command: `npm run build`; output directory: `dist`. Supabase remains the application backend. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the Cloudflare Pages production and preview environments.
