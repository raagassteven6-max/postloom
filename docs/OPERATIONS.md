# Operations

## Environments

- **Local development:** Vite on `http://localhost:5173`, local `.env.local`, preferably local Supabase.
- **Production:** Cloudflare Pages and the designated Supabase project.
- Keep production credentials separate from local credentials.

## Frontend environment

| Variable | Location | Public? |
|---|---|---|
| `VITE_SUPABASE_URL` | local `.env.local` / hosting build environment | Yes |
| `VITE_SUPABASE_PUBLISHABLE_KEY` or legacy `VITE_SUPABASE_ANON_KEY` | same | Yes; RLS is mandatory |
| `VITE_APP_ENV` | same | Yes; `development` or `production` |
| `APP_ORIGIN` | Supabase Edge Function environment | Server-side configuration |

Only the URL, public key and app environment are allowed `VITE_` variables. Never put service-role keys, Meta tokens, Google OAuth secrets, or AI provider keys in browser variables.

## Edge Functions

Shared CORS configuration requires an explicit `APP_ORIGIN` value matching the deployed frontend origin. For local development set it to `http://localhost:5173`. Do not use a wildcard origin for the private application.

The service-role client in `supabase/functions/_shared/supabase.ts` bypasses RLS. Use it only in trusted Edge Functions and never return privileged credentials or raw secret-bearing payloads to the browser.

Pass payloads that may contain credentials through `redactValue` / `redactText` before writing logs or event metadata.

## Migrations

Migrations are ordered by filename under `supabase/migrations/`. Review the complete chain and test it against a disposable local database before applying to any hosted project.

The hosted project's migration history has previously shown the two domain migration versions while the foundation migration's status was not established. Resolve that discrepancy first; do not run `supabase db push` until the remote ledger and schema have been reconciled.

## Verification

- `npm run typecheck`
- `npm test`
- `npm run build` (requires valid public Supabase URL, public key and app environment)
- `npm run scan:bundle`

Database/RLS verification remains a separate gate. The current SQL checks are manual and must be run only against a disposable local Supabase/Postgres environment until a guarded automated harness is committed.

## Backups and free-tier caveats

Confirm the actual Supabase plan and quotas in the dashboard. Do not assume automatic backups are included. Before production reliance, establish an independent export schedule and test restoration.


## Owner bootstrap

The browser cannot read or modify `public.app_owner`. After the complete migration chain (including `20261218000003_owner_check_rpc.sql`) has been safely applied to the intended environment:

1. Create the one owner account in Supabase Auth and disable public sign-ups.
2. Confirm the account's Auth user ID in the dashboard.
3. In the trusted Supabase SQL Editor, insert the singleton owner row, replacing the placeholder email:

   ```sql
   insert into public.app_owner (singleton, user_id)
   select true, id
   from auth.users
   where email = 'OWNER_EMAIL'
   on conflict (singleton) do nothing;
   ```

4. Verify `select singleton, user_id from public.app_owner;` returns exactly one row with the intended user ID.

Do not run this against the hosted Postloom project until the existing migration-history discrepancy and deployment provenance have been reconciled. Never expose the owner table through the Data API.
