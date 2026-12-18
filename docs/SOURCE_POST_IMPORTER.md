# Source Post Importer

## Product decision

The primary workflow is **Facebook URL first**. ZIP archive migration is postponed. The creator sends a post URL; the Postloom owner pastes it into Content Studio. The source is organized into a listing and republished as the owner's own marketing content. Buyer-facing destinations must be the owner's own listing/Page/post; source URLs remain internal.

## Local retrieval architecture

- The UI creates an owner-scoped `source_posts` record through the authenticated `source-import` Edge Function.
- The Postloom local worker runs on the owner's computer at `127.0.0.1:8765`.
- The worker opens a visible, persistent Chromium profile. The owner signs in manually. Cookies remain in that local profile. A short-lived JSON cookie file is created locally for the GraphQL library, with restrictive permissions, then deleted immediately after extraction; cookie values are never logged or sent to Postloom.
- The worker reads the largest rendered Facebook article/post text and metadata, then discovers visible photo and video elements.
- Only HTTPS media hosted on `*.fbcdn.net` is downloaded. The worker does not fetch arbitrary URLs.
- The worker streams each media response to a bounded temporary file, checks MIME and file signatures, enforces the existing 100 MiB limit, computes SHA-256, and streams uploads into the existing private `postloom-media` bucket.
- Image/video downloads run with a maximum concurrency of three and transient network/server failures retry up to three times.
- Each saved or failed attachment is recorded in `source_import_attachments`; the source row stores caption, author/title hint, timestamp hint, extracted property facts, counts, status and partial error details.
- When a source is associated with a listing in Source Post Inbox, successfully stored attachments become `media_assets` linked to that listing; the private attachment manifest retains the source relationship. Empty listing facts may be filled from extracted values; existing values are never overwritten.
- The existing Media Library and Content Studio then expose imported assets for selection in the user's own draft.

## Access and safety boundary

The worker first uses the MIT-licensed `facebook-gql-scraper` library against Facebook GraphQL with the owner's existing browser session, then supplements or falls back to the visible DOM. It reads only content available to that signed-in account. It does not solve CAPTCHAs, bypass checkpoints, defeat audience restrictions, rotate accounts/proxies, use stealth plugins, or automate around blocked access. A URL does not grant access to private content. If Facebook does not render the post or its media, the import is marked failed or partial; the user can request the original caption/media from the creator and use the existing Media Library upload path.

The local Chromium profile and GraphQL state file are password-equivalent secret material. Keep them outside the repository, do not share them, and do not include them in logs or support bundles. Supabase access tokens are sent from the signed-in UI to loopback only for the active import request; they are not persisted by the worker. No service-role key is used.

## Setup (Windows PowerShell)

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r worker/requirements.txt
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe worker/facebook_worker.py
```

Keep the worker terminal open. On first import, a visible Chromium window opens. Sign in manually if needed, then retry the URL. The browser profile is stored at `%USERPROFILE%\.postloom\facebook-profile`.

## URL-first workflow

1. Paste a Facebook post, photo, album, video, Reel, watch or `fb.watch` URL in Content Studio.
2. Postloom validates and saves the owner-scoped source record.
3. The local worker opens the URL in the owner's persistent browser session.
4. The worker retrieves rendered caption/metadata and downloads available photo/video attachments.
5. Media is validated and stored privately; every successful and failed attachment is recorded.
6. Review the source in Source Post Inbox and associate it with a listing.
7. Empty property facts are filled conservatively; existing listing values remain unchanged.
8. Imported media appears in the listing Media Library and can be selected in Content Studio drafts.

## Verified limitations

- Facebook DOM structure and media exposure can change; the worker cannot guarantee every album item or original-resolution variant is rendered.
- Facebook may deny CDN requests even when a post preview is visible. Those attachments are reported as failed/partial.
- Browser automation and real Facebook retrieval must be tested against posts the signed-in account is authorized to view. Unit tests do not prove live Facebook access.
- The worker uses `facebook-gql-scraper==0.13.0` (MIT) as its primary GraphQL extractor and Playwright/Chromium for the owner's visible login session and DOM fallback. It requires a local computer with Python and Chromium; it is intentionally not hosted in Vercel or Supabase Edge Functions.
