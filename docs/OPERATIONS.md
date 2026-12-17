# Operations

## Environments

- **Local development:** Vite on `http://localhost:5173`, local `.env`, preferably local Supabase.
- **Production:** Cloudflare Pages and the designated Supabase project.
- Keep production credentials separate from local credentials.

## Frontend environment

| Variable | Location | Public? |
|---|---|---|
| `VITE_SUPABASE_URL` | local `.env` / hosting build environment | Yes |
| `VITE_SUPABASE_ANON_KEY` | local `.env` / hosting build environment | Yes; RLS is mandatory |
| `APP_ORIGIN` | Supabase Edge Function environment | Server-side configuration |

Never place service-role keys, Meta tokens, Google OAuth secrets, or AI provider keys in any `VITE_*` variable or browser bundle.

## Edge Functions

Shared CORS configuration requires an explicit `APP_ORIGIN` value matching the deployed frontend origin. For local development set it to `http://localhost:5173`. Do not use a wildcard origin for the private application.

The service-role client in `supabase/functions/_shared/supabase.ts` bypasses RLS. Use it only in trusted Edge Functions and never return privileged credentials or raw secret-bearing payloads to the browser.

Pass payloads that may contain credentials through `redactObject` / `redactText` before writing logs or event metadata.

## Migrations

Migrations are ordered by filename under `supabase/migrations/`. Review the complete chain and test it against a disposable local database before applying to any hosted project.

The hosted project's migration history has previously shown the two domain migration versions while the foundation migration's status was not established. Resolve that discrepancy first; do not run `supabase db push` until the remote ledger and schema have been reconciled.

## Verification

- `npm run typecheck`
- `npm test`
- `npm run build` (requires valid public Supabase URL and anon key)
- `npm run scan:bundle`

Database/RLS verification remains a separate gate. The current SQL checks are manual and must be run only against a disposable local Supabase/Postgres environment until a guarded automated harness is committed.

## Backups and free-tier caveats

Confirm the actual Supabase plan and quotas in the dashboard. Do not assume automatic backups are included. Before production reliance, establish an independent export schedule and test restoration.
