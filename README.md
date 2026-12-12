# Postloom

Private, single-owner application for managing content across multiple Facebook Pages.
Authoritative spec: the Master Technical Blueprint v1.0 (see `docs/MASTER_BLUEPRINT.md`).

**Status: Phase 0 - foundation only.** The app is a secure shell (login, protected routes, navigation
placeholders) on top of a tested database foundation (owner lock, RLS, job registry, audit events,
notifications, redaction). No Facebook, Google Drive, or AI integration exists yet; none has been validated.
See `docs/IMPLEMENTATION_REPORT.md` for exactly what is and is not tested.

## Quick start

```bash
npm install                      # first run also creates package-lock.json - commit it
cp .env.example .env.local       # then fill in your Supabase URL + publishable key
npm run dev
```

First-time backend setup (apply migrations, create the owner account): `docs/OPERATIONS.md`.

## Commands

| Command | What it does |
|---|---|
| `npm run typecheck` | Strict TypeScript check of the whole project |
| `npm test` | Unit tests (env validation, route-guard logic, redaction, bundle scanner) |
| `npm run test:db` | Applies all migrations to a throwaway local PostgreSQL and runs the SQL tests (RLS, jobs, audit) |
| `npm run build` | Type-check + production build into `dist/` |
| `npm run scan:bundle` | Fails if `dist/` contains anything that looks like a secret |
| `npm run verify` | All of the above, in order |

## Layout

```
src/                 React app (app/, components/, modules/, services/, config/, utils/)
supabase/migrations/ The only way the database structure changes
supabase/functions/  Edge Functions (only _shared/ exists so far)
supabase/tests/      Database tests + local Supabase stand-in
tests/               Unit tests
scripts/             Build-time checks (secret scanner)
prototype/           Integration feasibility prototype (plan only - not started)
docs/                Technical documentation
```

Rule of thumb: **anything secret lives in Supabase Edge Function secrets, never in `VITE_` variables, never in git.**
