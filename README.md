# Postloom

Private, single-owner, multi-purpose content management for multiple Facebook Pages.

One shared content library; isolated Page identities, preferences and histories; AI-assisted drafting; explicit human approval before publishing.

## Stack
React 18 · TypeScript · Vite · Supabase · Cloudflare Pages · Meta Graph API · Google Drive · Gemini/Groq.

## Local setup
1. Run `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Run `npm run dev`.
5. Review and apply Supabase migrations.
6. Create the single owner account in Supabase Auth and disable public signups.

## Commands
- `npm run dev` — development server
- `npm run typecheck` — TypeScript check
- `npm run test` — unit tests
- `npm run build` — typecheck and production build

## Layout
- `src/` — frontend
- `supabase/migrations/` — database migrations
- `supabase/functions/` — trusted Edge Functions
- `docs/` — project engineering notes

## Security invariants
- Only the Supabase anon key may be included in browser code.
- Service-role keys and provider credentials stay server-side.
- Browser clients cannot create or mutate jobs, event history, audit history, or integration credentials.
- Every application table has RLS policies in its migration.
- Publishing requires explicit user approval.

**Specification note:** The separate Postloom Master Technical Blueprint was not present in the repository snapshot inspected for this repair. Add the approved source document at `docs/MASTER_BLUEPRINT.md`; this README intentionally does not reconstruct it from partial notes.
