# Source Post Importer

## Verified baseline
The connected Postloom Supabase project is active in ap-southeast-1. The importer migration is applied as version 20261218143300 and is committed in the repository with the matching filename. The applied chain includes the foundation jobs ledger, source_posts, media_assets, and the private postloom-media bucket (100 MiB/object). The repository already has a manual multi-file uploader and draft-to-media associations. The Supabase project currently has no deployed Edge Functions; the repository has only a health function. No reliable queue consumer or scheduled worker was found. A jobs row is a ledger, not a worker.

## Five phases
| Phase | Work | Result |
|---|---|---|
| 1 Foundation | Strict URL resolver, import columns, owner-scoped attachment manifest | DB migration applied; resolver and schema committed |
| 2 Meta adapter | OAuth, Graph API post/attachment access and permission checks | Blocked pending Meta app, OAuth and approved permissions; direct retrieval stays disabled |
| 3 Media transfer | 3 concurrent images, streamed video, MIME/size validation, SHA-256, idempotency and retries | Existing manual uploader/private bucket retained; importer downloader not enabled |
| 4 Review | Preserve source caption, extract deterministic hints, review before listing association | Assisted source-reference form wired into Content Studio; fact hints shown; media review/listing association still pending |
| 5 Verification | URL, unauthorized, expiry, interruption, repeat and media integration tests | URL/fact unit tests, TypeScript typecheck, production build and bundle secret scan passed in GitHub CI; live schema verified. Full media/Meta integration tests remain pending |

## Safety and operation
Only HTTPS URLs on explicit Facebook hosts are accepted. Redirect wrappers and foreign hosts are rejected. The resolver never fetches a supplied URL. Public visibility does not establish permission for automated collection or media reuse. Direct Meta access must remain disabled until the exact use is permitted, the app is configured, OAuth tokens are held server-side, and required app review is complete.

The new attachment manifest stores stable attachment references and status, not expiring CDN URLs. Use the existing private bucket and media_assets records for authorized files. Future transfer worker requirements: at most 3 concurrent images, streaming video, MIME plus file-signature validation, strict size/time limits, SHA-256, owner-folder storage paths, idempotent writes, bounded exponential retry and per-file partial failure.

## Required next actions
1. Configure the Meta app and complete the relevant app review/permission approval for the exact retrieval and media archival use case.
2. Implement OAuth code exchange and refresh in a trusted server function; never expose access tokens to the browser.
3. Deploy a bounded worker and a verified schedule/trigger before creating pending jobs. Prove lease recovery after worker termination.
4. Wire the review UI into Content Studio, attach user/creator-supplied files through the existing Media Library, and require confirmation before linking a listing.
5. Run local Supabase integration tests and npm run verify before production deployment.


## Deployment and CI record

- Supabase migration 20261218143300_source_post_importer_foundation applied successfully; source_posts import columns and attachment-manifest constraints were read back from the live Postgres schema.
- Supabase Edge Function source-import deployed ACTIVE with JWT verification enabled. It only creates an owner-scoped assisted source reference; it does not scrape or download Facebook content.
- Vercel production deployment for commit e9c2c04 is READY and includes the Content Studio assisted source-reference form.
- GitHub CI run 145 completed successfully: dependency install, TypeScript typecheck, unit tests, production build and production-bundle secret scan all passed.
- The separate Supabase local migration/pgTAP/Auth workflow was still pending at the time of this record; do not interpret its status as a pass.
