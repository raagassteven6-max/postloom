# Source Post Importer

## Product decision
The primary workflow is **Facebook URL first**. ZIP archive migration is postponed. The source is the creator's own personal/creator account; Postloom organizes content for migration into a dedicated formal listing Page. The creator sends a post URL; the Postloom owner pastes it into Content Studio.

## Current verified implementation
- A responsive Source Post Inbox is integrated into Content Studio. It lists the latest 100 owner-visible sources, filters by the database-supported import statuses, opens the original URL, edits the creator-supplied caption, and optionally associates a source with an existing listing.
- The inbox can refresh a URL reference idempotently and uploads creator-supplied files through the existing private listing Media Library. Media is stored as listing media; the UI does not claim a one-to-one source attachment relation.
- Source review updates are owner-scoped by the existing RLS policy; supported statuses are `not_started`, `awaiting_authorization`, `awaiting_review`, `partial`, `completed`, and `failed`.
- Strict HTTPS Facebook URL validation; unsupported hosts, credentials, ports and redirect wrappers are rejected.
- URL references can be saved before a listing draft exists (source_posts.listing_id is nullable).
- Duplicate URLs are detected per owner and platform; re-submitting updates last-seen time and only fills a previously empty caption.
- Original caption is retained without rewriting.
- Source URL and post-ID hints are stored; the importer does not fetch arbitrary Facebook pages, scrape logged-in content, or download CDN attachments.
- Existing private postloom-media bucket and Media Library remain the permitted media path.
- Edge Function source-import is deployed with JWT verification enabled (version 2).
- Meta app currently has Facebook Login with public_profile only. This identifies the authorizing account; it does not grant personal timeline post/media access.

## Retrieval boundary
A Facebook URL by itself is not authorization to retrieve private or personal-profile content. No automated personal-timeline Graph API access is enabled. The user_posts permission must not be assumed available or appropriate for commercial property-content migration. Public embed/oEmbed previews, when supported by Meta for a particular post, are previews only and do not guarantee access to original downloadable attachments.

For inaccessible content, Postloom must show a clear assisted path: request the creator to provide the original caption and media directly, then upload those files through the existing private Media Library. Do not use unrestricted scraping, logged-in browser automation, anti-bot bypass, or expiring CDN URL harvesting.

## URL-first workflow
1. Paste a Facebook post URL in Content Studio.
2. Validate and normalize it server-side.
3. Save an owner-scoped source reference, even when no listing exists yet.
4. Detect repeat submissions and reuse the existing source record.
5. Preserve the supplied original caption exactly.
6. Add permitted creator-supplied media through the existing Media Library.
7. Review facts and media, then associate the source with a listing/draft when that review flow is implemented.

## Remaining work
- Build a source inbox/review panel that lists saved URLs and lets the owner edit the supplied caption without altering the original value.
- Implement a Meta-compliant public preview adapter only after confirming current oEmbed requirements, token handling and allowed use. A preview is not a media download.
- Implement attachment transfer only for sources and media that are actually authorized and retrievable; retain MIME/signature/size checks, SHA-256, at most three concurrent image transfers, streamed video, idempotency and partial recovery.
- Implement explicit source-to-listing association and review UI. Never overwrite confirmed listing fields.
- Add automated Edge Function integration tests for authenticated/unauthenticated requests, invalid URLs, duplicate submissions, and owner isolation; run media tests only against authorized fixtures.

## Queue decision
Do not create background jobs for URL capture or preview-only work. A durable queue is required only when authorized media transfer is implemented. Before adding jobs, deploy and verify a real scheduled consumer; a jobs table does not execute itself.

## User actions
- No additional Meta permission is needed for saving URL references.
- Keep the Meta app unpublished and retain only public_profile while its role is limited to sign-in identity.
- The creator may need to supply original caption/media manually when Facebook does not expose them through a permitted API.
