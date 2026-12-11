# Integration Feasibility Prototype — Plan

Isolated, disposable validation of unresolved external dependencies
(blueprint §21). **Authentication success ≠ operation success.** Each test
records: what was tested, config/account requirements, permissions
granted, request/response behavior, failures, error codes, rate-limit
behavior, supported workarounds, viability verdict, required blueprint
changes.

No scraping, no browser-login workarounds, no publishing or external
account modification without explicit owner authorization.

## Test matrix

| # | Area | Test | Success criterion |
|---|---|---|---|
| 1 | Meta | OAuth connect own Page | Token + Page list returned; scopes/tasks recorded |
| 2 | Meta | Page info + capability matrix | Each capability read/publish/edit/delete/insights independently confirmed |
| 3 | Meta | Publish test post to own Page | Post ID returned; visible on Page |
| 4 | Meta | Third-party public Page post retrieval | What metadata is actually accessible (PPCA or not) |
| 5 | Meta | Photo vs video retrieval | Separate results; note metadata-without-bytes cases |
| 6 | Drive | OAuth + create content folder | Folder ID returned under `drive.file` scope |
| 7 | Drive | Upload + backend retrieval | Bytes retrieved server-side; resumable upload on large file |
| 8 | Supabase | Background job | Job completes after browser closes; checkpoint resume works |
| 9 | AI | Gemini + Groq representative calls | Quotas, latency, structured-JSON reliability, 429 handling |

## Hard stop conditions

- If Meta third-party media retrieval is not permitted → assisted/manual import becomes the primary path (already a required fallback, blueprint §8.2).
- If `drive.file` cannot reach the intended folder workflow → evaluate the smallest scope increase; document consent-screen status.
- Record everything in a results document; update the blueprint's §20 risk table with verdicts.
