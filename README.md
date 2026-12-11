# Postloom

Private, single-user, multi-purpose content management for Facebook Pages.
Authoritative specification: `docs/MASTER_BLUEPRINT.md` (v1.0).

## Stack

React 18 + TypeScript (strict) + Vite · Supabase (Postgres, Auth, Edge Functions, Queues, Cron) · Cloudflare Pages · Meta Graph API · Google Drive · Gemini / Groq.

## Quick start (local)

1. `npm install`
2. Copy `.env.example` → `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. `npm run dev`
4. Apply migrations: `supabase link --project-ref <ref>` then `supabase db push`
   (or run the SQL in `supabase/migrations/` manually in the SQL editor).
5. Create the single authorized user in Supabase Auth (email + password). There is **no public registration**.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check + production build |
| `npm run test` | Vitest unit tests |
| `npm run typecheck` | TypeScript strict check |

## Layout

- `src/` — frontend (modules per blueprint §17)
- `supabase/migrations/` — database schema (only structural change mechanism)
- `supabase/functions/` — Edge Functions (all external integration server-side)
- `docs/` — design, operations, and plan documents

## Security invariants (do not violate)

- Only the Supabase **anon** key exists in frontend code.
- Service-role keys, Meta/Google tokens, and AI provider keys live **only** in Edge Function secrets.
- Log/event payloads pass through `src/utils/redact.ts` before persistence.
- Every new table gets RLS policies in the same migration that creates it.
