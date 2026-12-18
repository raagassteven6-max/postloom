# Postloom local Facebook worker

The worker runs on the owner's computer. It opens a visible Chromium profile, lets the owner sign in normally, and reads only content Facebook renders to that account. It does not export cookies, solve CAPTCHAs, rotate accounts/proxies, invoke stealth plugins, or bypass audience restrictions.

## Setup (Windows PowerShell)

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r worker/requirements.txt
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe worker/facebook_worker.py
```

Keep this terminal open while importing. The first import opens Chromium; sign in manually if Facebook asks. The persistent profile is stored at `%USERPROFILE%\.postloom\facebook-profile`. Never share that directory. Do not copy its contents into Git, cloud storage, issue reports or support logs.

The UI connects only to `127.0.0.1:8765`. The worker sends media directly to the existing private `postloom-media` bucket using the current signed-in Postloom user's short-lived Supabase access token. The token is held in request memory only and is not written to disk or logs.

## Supported behavior

- Reads the largest rendered post/article text and title/author hint.
- Discovers visible photo/video elements and downloads only HTTPS media hosted on `*.fbcdn.net`.
- Validates response MIME, file signature and the 100 MiB storage limit.
- Downloads at most three media objects concurrently; computes SHA-256.
- Uploads objects under `{owner_id}/{source_post_id}/` and records attachment state/checksum.
- Updates the source post with caption, author hint, extracted property facts, and completed/partial status.
- Reports individual failed attachments without discarding successful ones.

A Facebook login/checkpoint is handled only by waiting for the owner to complete it manually in the visible browser. The worker does not evade it. If Facebook does not render the post or media to the signed-in account, import fails or is partial and reports that result. Facebook DOM changes can require selector maintenance. A visible DOM scrape is not guaranteed to expose every carousel item or original-resolution asset.

## Security

- Bind address is loopback only.
- No cookies/session files are sent to Postloom. The GraphQL cookie file is temporary and deleted after each extraction; the local profile and cached GraphQL request state are password-equivalent secrets.
- No arbitrary remote URLs are fetched; media hosts must match `*.fbcdn.net`.
- No authorization headers or cookies are logged.
- The browser profile is local and should be treated as a password-equivalent secret.
