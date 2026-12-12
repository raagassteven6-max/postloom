# Operations

## Environment separation
Two environments only (blueprint section 2): **local development** and **production**. Each has its own
Supabase project, its own OAuth apps/redirect URLs, and its own secrets. Never reuse a production key locally.

## Environment variables
| Variable | Where | Public? | Purpose |
|---|---|---|---|
| `VITE_SUPABASE_URL` | `.env.local`; Cloudflare Pages build env | Yes | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | same | Yes (by design) | Publishable/anon key. Safe only because RLS protects data |
| `VITE_APP_ENV` | same | Yes | `development` or `production` (required) |
| `META_APP_ID`, `META_APP_SECRET`, `META_GRAPH_API_VERSION` | Supabase secrets | **No** | Meta OAuth/API (Milestone 2) |
| `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` | Supabase secrets | **No** | Drive OAuth (Milestone 4) |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | Supabase secrets | **No** | AI providers (Milestone 5) |
| `TOKEN_ENCRYPTION_KEY` | Supabase secrets | **No** | App-level token encryption, if chosen (Milestone 2) |

Set backend secrets with `supabase secrets set NAME=value`. Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY` and
`SUPABASE_SERVICE_ROLE_KEY` to Edge Functions automatically; never copy the service-role key anywhere else.

Four guards stop secrets reaching the browser: (1) `.gitignore` excludes `.env*`; (2) **`vite build` itself refuses to run** if any `VITE_` variable is not on the approved list (`ALLOWED_PUBLIC_ENV_NAMES` in `src/config/env.ts`), if `VITE_APP_ENV` is missing, or if the publishable key is not recognisably public (`sb_publishable_...` or an `anon` JWT); (3) the same check runs again in the browser at startup and shows a clear error screen; (4) `npm run scan:bundle` fails (exit 1) if `dist/` contains secret-shaped strings, and exits 2, never 0, if it could not scan.
To publish a new public variable on purpose, add its name to `ALLOWED_PUBLIC_ENV_NAMES`.
Because the build validates the environment, `npm run build` needs the three `VITE_` variables set (in `.env.local` or the host's build settings).

## One-time setup (owner)
1. **GitHub:** create a private repo, push this folder. Never commit `.env*`.
2. **Supabase project:** create one for production. In Authentication settings **disable "Allow new users to sign up"** (also set in `supabase/config.toml` for local).
3. **Apply migrations:** `supabase link --project-ref <ref>` then `supabase db push` (or paste each file from `supabase/migrations/` into the SQL editor, in filename order).
4. **Create the owner user:** Dashboard > Authentication > Users > *Add user* (email + password, mark confirmed).
5. **Lock the app to that user** (SQL editor, run once):
   ```sql
   insert into public.app_owner (user_id)
   select id from auth.users where email = 'YOUR-EMAIL@example.com';
   ```
   Verify: `select count(*) from public.app_owner;` returns 1. Until this row exists, nobody can see any data - including you.
6. **Cloudflare Pages:** connect the GitHub repo. Build command `npm run build`, output directory `dist`, Node 20+. Add the three `VITE_` variables. `public/_redirects` makes deep links work.
7. Open the site, sign in. A "Could not verify your account" screen means migrations or step 5 are missing.

## Verification
`npm run verify` runs typecheck, unit tests, database tests, build and bundle scan. Run it before every deploy.
Database tests need PostgreSQL 15+ binaries locally (they create and delete a temporary cluster; they never touch a real database).

## Known testing gaps (as of Phase 0)
- Database tests run on plain PostgreSQL with a small stand-in for Supabase's auth functions (`supabase/tests/00_supabase_shim.sql`). They prove RLS and trigger logic, **not** real Supabase JWT handling, pgmq, pg_cron or Edge Functions.
- The frontend has never been built or run in a browser; see IMPLEMENTATION_REPORT.md.

## Security headers
`public/_headers` sets `X-Frame-Options`, `X-Content-Type-Options` and `Referrer-Policy`, and a Content-Security-Policy in **report-only** mode. It has not been tested against a real deployment. After the first deploy, open the browser console, confirm there are no CSP violation warnings, then rename the header to `Content-Security-Policy` to enforce it.

## Backups (blueprint 12.5)
Not yet configured. Required before production use: confirm the Supabase plan; if no automated backups, schedule and **test a restore** of independent exports. An export button existing is not a backup.

## Troubleshooting
| Symptom | Likely cause |
|---|---|
| "Postloom is not configured correctly" screen | Missing/invalid `VITE_` variables - the screen lists which |
| "Could not verify your account" | Migrations not applied, or `app_owner` row missing, or network error |
| "This account is not authorized" | Signed in with an account that is not the one in `app_owner` |
| Sign-in "Email not confirmed" | Mark the user confirmed in the dashboard |
