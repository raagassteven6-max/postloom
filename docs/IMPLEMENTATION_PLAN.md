# Implementation Plan — Status

Milestones per blueprint §18. Status reflects the delivered Phase 0 foundation.

| Milestone | Scope | Status |
|---|---|---|
| 1 — Foundation | Repo, React/TS/Vite, auth, migrations, RLS, job registry, audit, notifications | **In progress (this deliverable)** |
| 2 — Page Management | Meta OAuth, Page discovery, profiles, onboarding | Not started |
| 3 — Content Library | CRUD, templates, dynamic fields | Not started |
| 4 — Drive + Import | OAuth, archive, batches, manual fallback | Not started |
| 5 — AI Engine + Studio | Router, extraction, 3 alternatives, versions | Not started |
| 6 — Publishing | Drafts, approvals, snapshots, scheduling, reconciliation | Not started |
| 7 — Analytics | Daily sync, metric registry, dashboards | Not started |
| 8 — Settings + Recovery | Job monitor UI, exports, diagnostics | Not started |
| 9 — Full integration testing | End-to-end lifecycle | Not started |

## Dependency decisions (Phase 0)

- **react-router-dom v6**: routing + protected routes. Justified: de-facto standard, no heavier state machinery needed yet.
- **No UI component library / styling framework chosen yet**: plain CSS with design tokens. Per blueprint §2 these are decided at foundation based on need — deferred to Milestone 2 UI work.
- **No state-management library**: React context + Supabase client suffice for single-user v1; revisit if data-fetching patterns demand it.
- **No form-validation / charting libraries**: not needed until Milestones 5–7.
- **Hand-rolled env validation** instead of zod: keeps dependency surface minimal; validation is 20 lines.
- **vitest**: unit tests without a browser runner; integration tests against Supabase are added when credentials exist.
