# Integration constraints

**Everything below is the blueprint's research baseline (Dec 12, 2026). Phase 0 did not verify any of it
against live APIs.** Treat each line as "claimed, not yet tested". The feasibility prototype
(`docs/FEASIBILITY_PLAN.md`) exists to turn these claims into observed facts.

Rule: successful authentication is not proof that an operation works. Record each operation separately.

## Meta Graph API
| Topic | Baseline claim (unverified) | Consequence for design |
|---|---|---|
| API version | v27.0 identified; must stay configurable | `META_GRAPH_API_VERSION` setting; check currently supported version first |
| Permissions | `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `read_insights`, `pages_read_user_content`, `pages_manage_metadata` possible; exact set is per-endpoint | Capability matrix per Page; never infer from OAuth success |
| Page tasks | `CREATE_CONTENT`, `ANALYZE`, `MODERATE`, `MANAGE` | Inspect tasks per Page |
| Third-party Page content | Needs Public Page Public Content Access (approval); archival/republication may not fit the approved use case | Manual import must work without it (required fallback) |
| Page Feed | ~600 ranked posts/year, max 100 per request; permalink lookup limits untested | Test the exact retrieval method |
| Media | Metadata does not guarantee downloadable original media; third-party video especially restricted | Test photo and video separately |
| Photo publishing | JPEG/BMP/PNG/GIF/TIFF, max 10 MB; unpublished photos kept ~24h | Upload close to publish time |
| Video scheduling | 10 minutes to 6 months window | Revalidate before building scheduling rules |
| Insights | 100-like threshold, daily updates, ~2y history, 90-day query windows, metric deprecations from Jun 15 2026 | Metric registry; missing is never zero |
| Rate limits | Token-type dependent; `4,800 x engaged users` per rolling 24h for some tokens | Read usage headers; adaptive concurrency; no hardcoded limit |

## Google Drive
| Topic | Baseline claim (unverified) | Consequence |
|---|---|---|
| Scope | Prefer `drive.file`; must test app-created root folder AND user-selected existing folders | Do not broaden silently |
| Token life | OAuth "Testing" mode may expire refresh tokens after 7 days | Review consent-screen status before production |
| Uploads | Simple/multipart for small, resumable for large; 5 TB max file; 750 GB/day Workspace limit | Record checkpoints per file |
| Quotas | 1,000,000 units/min/project; 325,000/min/user/project | Backoff on 403/429 |

## Supabase
| Topic | Baseline claim (unverified) | Consequence |
|---|---|---|
| Edge Functions | Free: 256 MB memory, 150 s wall clock, 2 s CPU. Pro: 400 s wall clock | No large-media processing, no long synchronous work |
| Queues | pgmq-based; at-least-once delivery | Handlers must be idempotent; reconcile external state before retry |
| Cron | <= 8 concurrent jobs, <= 10 min each | Cron only dispatches into queues |
| Backups | Daily automatic backups on Pro+; none on Free | Verify plan; schedule independent exports if Free |
| Service role | Bypasses RLS | Never in browser (enforced by env validation + bundle scanner) |

## Gemini / Groq / Cloudflare Pages
- Gemini free tier: quotas vary by model/project; content may be used to improve Google products (accepted by owner, blueprint 9.3). Do not hardcode model IDs or quotas.
- Groq: limits vary by model and account; use `retry-after`; model IDs get deprecated. Do not assume Developer-plan quotas on a Free plan.
- Cloudflare Pages (Free): 1 concurrent build, 500 builds/month, 20 min timeout. Static React only; no Workers.

## Phase 0 findings that touch these constraints
- Not one external API was called in Phase 0. No credentials were available.
- The local test database had no pgmq or pg_cron, so queue/cron behavior is untested (see report).
