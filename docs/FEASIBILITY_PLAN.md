# Integration feasibility prototype - plan

**Status: NOT STARTED.** No integration has been tested. Every row below is BLOCKED on credentials/accounts the project does not yet have.
The prototype is small and disposable (`prototype/`), must not become a second application, and must never publish or modify an
external account without the owner's explicit go-ahead for that specific test.

## Rules
- Distinguish **authentication success** from **operation success**; record both separately.
- Record raw request/response shapes, error codes, quota headers - redacted (use `redactValue`).
- No scraping, no browser-login workarounds.
- Each result is written into `prototype/RESULTS.md` using the template there.

## Prerequisites (all missing today)
| Need | Provided by |
|---|---|
| Supabase project (URL, keys, plan known) | Owner |
| Meta developer app + test/own Facebook Page you administer | Owner |
| A real third-party Page post URL (photo post, video post, shared post) to try | Owner |
| Google Cloud project + OAuth consent screen (note Testing vs Production) | Owner |
| Gemini API key (AI Studio), Groq API key | Owner |

## Test matrix
| ID | Area | Question to answer | Pass means | Status |
|---|---|---|---|---|
| S1 | Supabase | Do `pgmq` and `pg_cron` enable on this project/plan? | Extensions installed; queue created | BLOCKED (no project) |
| S2 | Supabase | Does a job created via Edge Function complete after the browser closes? | Job reaches `succeeded` with browser closed | BLOCKED |
| S3 | Supabase | Retry + checkpoint: kill worker mid-job; does retry resume from checkpoint without redoing finished steps? | Verified from `job_events` | BLOCKED |
| S4 | Supabase | Duplicate queue delivery: is the handler idempotent? | Second delivery causes no second side effect | BLOCKED |
| M1 | Meta | OAuth connect to own Page; which permissions/tasks are actually granted? | Granted list recorded | BLOCKED |
| M2 | Meta | Page discovery and Page info read | Fields returned recorded | BLOCKED |
| M3 | Meta | Test post to own Page (**owner approval required**) | Post id returned and visible; reconcile read matches | BLOCKED |
| M4 | Meta | Third-party public Page post retrieval (PPCA) | Access granted or exact denial recorded | BLOCKED |
| M5 | Meta | Photo bytes retrievable from third-party post? | Bytes downloaded or exact limitation recorded | BLOCKED |
| M6 | Meta | Video bytes retrievable? | Same | BLOCKED |
| G1 | Drive | OAuth with `drive.file`; token lifetime in Testing mode | Scope + expiry recorded | BLOCKED |
| G2 | Drive | Create root + content folder; can the app re-find them later with `drive.file`? | Yes/no recorded | BLOCKED |
| G3 | Drive | Upload via simple and resumable; resume after interruption | Both verified | BLOCKED |
| G4 | Drive | Backend retrieval of the uploaded file (bytes match) | Checksum equal | BLOCKED |
| G5 | Drive | Can the user select an existing folder under `drive.file`? | Yes/no recorded | BLOCKED |
| A1 | Gemini | Connect + representative text task | Response recorded | BLOCKED |
| A2 | Gemini | Structured extraction (JSON) from sample listing text; does it invent missing fields? | Missing stays missing | BLOCKED |
| A3 | Groq | Connect + same tasks | Response recorded | BLOCKED |
| A4 | Both | Quota/429 behavior and headers | Recorded | BLOCKED |

## Output
`prototype/RESULTS.md` -> for each integration: what was tested, config required, permissions granted, request/response behavior,
successes, failures with error codes, rate-limit behavior, officially supported workarounds, viable yes/no, required blueprint changes.
