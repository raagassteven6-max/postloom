# Operations

## Environments

- **Local dev**: Vite on `http://localhost:5173`, local `.env`, local or cloud Supabase project.
- **Production**: Cloudflare Pages + production Supabase project.
- No hosted staging in v1. Credentials, OAuth apps, and databases are strictly separated.

## Secrets handling

| Secret | Location |
|---|---|
| Supabase anon key | Frontend env (public by design, protected by RLS) |
| Supabase service-role key | Edge Function secrets only |
| Meta app credentials / Page tokens | Edge Function secrets + encrypted storage (Milestone 2) |
| Google OAuth credentials | Edge Function secrets only |
| Gemini / Groq keys | Edge Function secrets only |

Redaction: pass any payload that may contain credentials through `redactObject` / `redactText` before writing to `job_events`, `audit_events`, or logs.

## Edge Function configuration

Set the `APP_ORIGIN` secret/environment variable to the exact deployed frontend origin (for example, `https://your-app.example`). Local development must explicitly set it to `http://localhost:5173`. The shared CORS module intentionally fails during function startup when `APP_ORIGIN` is missing; it never silently falls back to localhost in production.

## Migrations

```bash
supabase link --project-ref <ref>
supabase db push          # apply migrations
supabase migration new <name>  # create next migration
```

## Backups

- Pro plan and above: automated daily backups (verify plan retention).
- Free plan: schedule verified `pg_dump` exports; an export button is NOT a backup.
- Document and test restoration before relying on any backup.

## Known operational risks (from blueprint §13, revalidate at implementation)

- Google OAuth Testing mode: Drive-scope refresh tokens may expire after 7 days.
- Edge Functions: 150 s wall-clock (free) / 400 s (paid), 256 MB, 2 s CPU — never buffer large media in functions.
- Supabase Queues: at-least-once delivery — idempotency is mandatory.
- Cron: ≤ 8 concurrent jobs, ≤ 10 min per job; dispatch to Queues, don't run long work in Cron.
