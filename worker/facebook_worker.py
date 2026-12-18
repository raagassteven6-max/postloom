#!/usr/bin/env python3
"""Postloom local Facebook importer. Uses a user-visible persistent browser session.

No credential export, stealth plugins, CAPTCHA solving, proxy rotation, or access-control
bypass. The owner signs in interactively and the worker only reads content rendered to
that session. Cookies remain inside Playwright's local profile and are never logged.
"""
from __future__ import annotations

import asyncio
import hashlib
import http.client
import json
import mimetypes
import os
import re
import threading
import tempfile
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from urllib.parse import parse_qsl, quote, urlparse

from playwright.async_api import async_playwright

HOST = "127.0.0.1"
PORT = int(os.getenv("POSTLOOM_WORKER_PORT", "8765"))
PROFILE = Path(os.getenv("POSTLOOM_FACEBOOK_PROFILE", Path.home() / ".postloom" / "facebook-profile"))
MAX_BYTES = 100 * 1024 * 1024
ALLOWED_MIME = {
    "image/jpeg": (".jpg", lambda b: b.startswith(b"\xff\xd8\xff")),
    "image/png": (".png", lambda b: b.startswith(b"\x89PNG\r\n\x1a\n")),
    "image/gif": (".gif", lambda b: b.startswith((b"GIF87a", b"GIF89a"))),
    "image/webp": (".webp", lambda b: len(b) > 12 and b[:4] == b"RIFF" and b[8:12] == b"WEBP"),
    "image/heic": (".heic", lambda b: len(b) > 12 and b[4:8] == b"ftyp"),
    "video/mp4": (".mp4", lambda b: len(b) > 12 and b[4:8] == b"ftyp"),
    "video/quicktime": (".mov", lambda b: len(b) > 12 and b[4:8] == b"ftyp"),
    "video/webm": (".webm", lambda b: b.startswith(b"\x1aE\xdf\xa3")),
}
CDN_HOST_RE = re.compile(r"(^|\.)fbcdn\.net$", re.I)
ID_RE = re.compile(r"^[0-9a-fA-F-]{36}$")


def safe_json(handler: BaseHTTPRequestHandler, status: int, payload: dict) -> None:
    body = b"" if status == 204 else json.dumps(payload, ensure_ascii=False).encode()
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    origin = handler.headers.get("Origin", "")
    allowed = {"http://localhost:5173", "http://127.0.0.1:5173", "https://postloom-ashen.vercel.app", "https://postloom-4f0.pages.dev"}
    handler.send_header("Access-Control-Allow-Origin", origin if origin in allowed else "null")
    handler.send_header("Access-Control-Allow-Private-Network", "true")
    handler.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
    handler.send_header("Access-Control-Allow-Headers", "Content-Type")
    handler.send_header("Vary", "Origin")
    handler.end_headers()
    handler.wfile.write(body)


def download_media_stream(url: str, cookies: list[dict], user_agent: str):
    """Stream a CDN response to a bounded temporary file; never log its URL or cookies."""
    cookie_header = "; ".join(f"{item['name']}={item['value']}" for item in cookies if item.get("name") and item.get("value"))
    last_error = "media_download_failed"
    for attempt in range(3):
        temp_path = None
        try:
            headers = {"User-Agent": user_agent or "Mozilla/5.0", "Accept": "*/*"}
            if cookie_header:
                headers["Cookie"] = cookie_header
            request = Request(url, headers=headers)
            with urlopen(request, timeout=60) as response:
                mime = response.headers.get("content-type", "").split(";", 1)[0].strip().lower()
                declared = response.headers.get("content-length")
                if declared and int(declared) > MAX_BYTES:
                    raise ValueError("media_exceeds_100_mib")
                digest = hashlib.sha256()
                size = 0
                prefix = b""
                with tempfile.NamedTemporaryFile(prefix="postloom-media-", delete=False) as target:
                    temp_path = target.name
                    while True:
                        chunk = response.read(1024 * 1024)
                        if not chunk:
                            break
                        size += len(chunk)
                        if size > MAX_BYTES:
                            raise ValueError("media_exceeds_100_mib")
                        if len(prefix) < 32:
                            prefix += chunk[:32 - len(prefix)]
                        digest.update(chunk)
                        target.write(chunk)
                if not size:
                    raise ValueError("empty_media")
                valid_media(mime, prefix)
                return temp_path, mime, size, digest.hexdigest()
        except HTTPError as exc:
            last_error = f"media_http_{exc.code}"
            if exc.code not in (429, 500, 502, 503, 504):
                break
        except (URLError, TimeoutError):
            last_error = "media_network_error"
        except Exception as exc:
            last_error = str(exc)[:160]
            if temp_path:
                try: os.unlink(temp_path)
                except OSError: pass
            if isinstance(exc, ValueError):
                break
        if temp_path:
            try: os.unlink(temp_path)
            except OSError: pass
        if attempt < 2:
            time.sleep(1 + attempt)
    raise RuntimeError(last_error)


def upload_media_stream(supabase_url: str, object_path: str, anon_key: str, token: str, file_path: str, mime: str, size: int):
    parsed = urlparse(supabase_url)
    connection = http.client.HTTPSConnection(parsed.hostname, timeout=120)
    encoded = "/".join(quote(part, safe="") for part in object_path.split("/"))
    endpoint = f"/storage/v1/object/postloom-media/{encoded}"
    try:
        connection.putrequest("POST", endpoint)
        connection.putheader("apikey", anon_key)
        connection.putheader("Authorization", "Bearer " + token)
        connection.putheader("Content-Type", mime)
        connection.putheader("Content-Length", str(size))
        connection.putheader("x-upsert", "true")
        connection.endheaders()
        with open(file_path, "rb") as source:
            while True:
                chunk = source.read(1024 * 1024)
                if not chunk: break
                connection.send(chunk)
        response = connection.getresponse()
        response.read()
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"storage_upload_failed_{response.status}")
    finally:
        connection.close()


def upload_media_with_retry(supabase_url: str, object_path: str, anon_key: str, token: str, file_path: str, mime: str, size: int):
    last_error = "storage_upload_failed"
    for attempt in range(3):
        try:
            return upload_media_stream(supabase_url, object_path, anon_key, token, file_path, mime, size)
        except Exception as exc:
            last_error = str(exc)[:160]
            transient = any(code in last_error for code in ("_429", "_500", "_502", "_503", "_504")) or any(word in last_error.lower() for word in ("timeout", "timed out", "connection reset", "network"))
            if not transient or attempt == 2:
                raise
            time.sleep(1 + attempt)
    raise RuntimeError(last_error)


def rest_request(url: str, anon_key: str, access_token: str, method: str, payload=None, content_type="application/json"):
    data = payload if isinstance(payload, bytes) else (json.dumps(payload).encode() if payload is not None else None)
    req = Request(url, data=data, method=method, headers={
        "apikey": anon_key, "Authorization": "Bearer " + access_token,
        "Content-Type": content_type, "Prefer": "return=minimal",
    })
    try:
        with urlopen(req, timeout=60) as response:
            return response.status, response.read()
    except HTTPError as exc:
        # Never include request headers or token values in errors.
        raise RuntimeError(f"Supabase request failed ({exc.code}).") from None
    except URLError:
        raise RuntimeError("Supabase connection failed.") from None


def valid_media(content_type: str, body: bytes):
    mime = content_type.split(";", 1)[0].strip().lower()
    if mime not in ALLOWED_MIME:
        raise ValueError("unsupported_mime")
    if not body or len(body) > MAX_BYTES:
        raise ValueError("invalid_file_size")
    if not ALLOWED_MIME[mime][1](body[:32]):
        raise ValueError("file_signature_mismatch")
    return mime, ALLOWED_MIME[mime][0]


async def extract_and_store(data: dict) -> dict:
    source_url = data.get("sourceUrl", "")
    source_id = data.get("sourcePostId", "")
    supabase_url = data.get("supabaseUrl", "").rstrip("/")
    anon_key, token = data.get("anonKey", ""), data.get("accessToken", "")
    owner_id = data.get("ownerId", "")
    from urllib.parse import urlparse
    source_host = (urlparse(source_url).hostname or "").lower()
    if urlparse(source_url).scheme != "https" or source_host not in {"facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.watch", "www.fb.watch"}:
        raise ValueError("unsupported_facebook_url")
    if not ID_RE.fullmatch(source_id) or not ID_RE.fullmatch(owner_id):
        raise ValueError("invalid_owner_or_source_id")
    supabase_host = (urlparse(supabase_url).hostname or "").lower()
    if not (urlparse(supabase_url).scheme == "https" and (supabase_host.endswith(".supabase.co") or supabase_host.endswith(".supabase.in")) and anon_key and token):
        raise ValueError("invalid_supabase_session")

    async with async_playwright() as p:
        PROFILE.mkdir(parents=True, exist_ok=True)
        context = await p.chromium.launch_persistent_context(
            user_data_dir=str(PROFILE), headless=False, viewport={"width": 1440, "height": 1000},
            accept_downloads=False,
        )
        try:
            page = context.pages[0] if context.pages else await context.new_page()
            await page.goto(source_url, wait_until="domcontentloaded", timeout=60000)
            await page.wait_for_timeout(3500)
            for _ in range(3):
                await page.evaluate("window.scrollBy(0, Math.min(window.innerHeight * 0.8, 700))")
                await page.wait_for_timeout(650)
            if "login" in page.url.lower() or "checkpoint" in page.url.lower():
                # User completes login/checkpoint manually; never automate or evade it.
                await page.wait_for_url(lambda url: "login" not in url.lower() and "checkpoint" not in url.lower(), timeout=180000)
                await page.goto(source_url, wait_until="domcontentloaded", timeout=60000)
                await page.wait_for_timeout(3500)
            resolved_host = (urlparse(page.url).hostname or "").lower()
            if resolved_host not in {"facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.watch", "www.fb.watch"}:
                raise ValueError("facebook_redirect_host_not_allowed")

            dom_extracted = await page.evaluate("""() => {
              const articles = [...document.querySelectorAll('[role="article"], article')];
              const article = articles.sort((a,b) => (b.innerText||'').length-(a.innerText||'').length)[0];
              const root = article || document.querySelector('main') || document.body;
              const text = (root?.innerText || '').trim().slice(0, 20000);
              const images = [...(root?.querySelectorAll('img') || [])].map(img => ({
                url: img.currentSrc || img.src || '',
                width: img.naturalWidth || img.width || 0,
                height: img.naturalHeight || img.height || 0,
                alt: img.alt || ''
              })).filter(x => x.url && x.width >= 120 && x.height >= 120);
              const videos = [...(root?.querySelectorAll('video') || [])].map(v => ({
                url: v.currentSrc || v.src || v.querySelector('source')?.src || '',
                poster: v.poster || ''
              })).filter(x => x.url);
              const title = document.querySelector('meta[property="og:title"]')?.content || document.title || '';
              const description = document.querySelector('meta[property="og:description"]')?.content || '';
              const time = root?.querySelector('abbr[data-utime]')?.getAttribute('data-utime') || null;
              return {text, images, videos, title, description, timestamp: time};
            }""")
            browser_user_agent = await page.evaluate("navigator.userAgent")
            facebook_cookies = await context.cookies("https://www.facebook.com")
            resolved_source_url = page.url
            graphql_data = await asyncio.to_thread(extract_graphql_post, resolved_source_url, facebook_cookies, browser_user_agent)
            if graphql_data:
                extracted = {**dom_extracted, **graphql_data}
                extracted["images"] = (graphql_data.get("images") or []) + (dom_extracted.get("images") or [])
                extracted["videos"] = (graphql_data.get("videos") or []) + (dom_extracted.get("videos") or [])
                extracted["text"] = graphql_data.get("text") or dom_extracted.get("text") or dom_extracted.get("description") or ""
                retrieval_method = "facebook_graphql"
            else:
                extracted = dom_extracted
                retrieval_method = "browser_dom_fallback"
            text = (extracted.get("text") or extracted.get("description") or "").strip()
            if not text and not extracted.get("images") and not extracted.get("videos"):
                raise RuntimeError("Facebook did not render accessible post content. Check the post's audience and your signed-in account.")
            author = (extracted.get("author") or extracted.get("title") or "").split(" | ")[0][:250]
            author_id = extracted.get("author_id")
            candidates = []
            for item in extracted.get("images", []):
                candidates.append(("image", item.get("url", ""), {"alt": item.get("alt", "")[:300], "width": item.get("width"), "height": item.get("height")}))
            for item in extracted.get("videos", []):
                candidates.append(("video", item.get("url", ""), {"poster": item.get("poster", "")[:1000]}))
            # Only fetch Facebook's media CDN. No arbitrary URL fetching / SSRF.
            unique, seen, unsupported = [], set(), []
            for kind, url, meta in candidates:
                parsed = urlparse(url)
                if not url or url in seen:
                    continue
                seen.add(url)
                if parsed.scheme != "https" or not CDN_HOST_RE.search(parsed.hostname or ""):
                    unsupported.append({"error": "unsupported_media_host", "type": kind, "url_hash": hashlib.sha256(url.encode()).hexdigest()})
                    continue
                unique.append((kind, url, meta))

            semaphore = asyncio.Semaphore(3)
            results, failures = [], []
            for item in unsupported:
                skipped_row = {
                    "owner_id": owner_id, "source_post_id": source_id,
                    "attachment_ref": item["url_hash"], "media_type": item["type"],
                    "status": "skipped", "error_message": "unsupported_media_host",
                    "metadata": {"source": "facebook_rendered_media"},
                }
                try:
                    await asyncio.to_thread(rest_request, f"{supabase_url}/rest/v1/source_import_attachments", anon_key, token, "POST", skipped_row)
                except Exception:
                    pass
            async def transfer(item):
                kind, media_url, meta = item
                async with semaphore:
                    try:
                        cookies = await context.cookies(media_url)
                        temp_path, mime, size, digest = await asyncio.to_thread(download_media_stream, media_url, cookies, browser_user_agent)
                        attachment_ref = hashlib.sha256(media_url.encode()).hexdigest()
                        existing_status, existing_body = await asyncio.to_thread(
                            rest_request,
                            f"{supabase_url}/rest/v1/source_import_attachments?select=id,status,storage_path&source_post_id=eq.{source_id}&attachment_ref=eq.{attachment_ref}",
                            anon_key, token, "GET"
                        )
                        existing_rows = json.loads(existing_body or b"[]")
                        if existing_rows and existing_rows[0].get("status") == "saved" and existing_rows[0].get("storage_path"):
                            try: os.unlink(temp_path)
                            except OSError: pass
                            return {"type": kind, "path": existing_rows[0]["storage_path"], "mimeType": mime, "size": size, "sha256": digest}
                        extension = ALLOWED_MIME[mime][0]
                        object_path = f"{owner_id}/{source_id}/{uuid.uuid4().hex}{extension}"
                        try:
                            await asyncio.to_thread(upload_media_with_retry, supabase_url, object_path, anon_key, token, temp_path, mime, size)
                        finally:
                            try: os.unlink(temp_path)
                            except OSError: pass
                        attachment = {
                            "owner_id": owner_id, "source_post_id": source_id,
                            "attachment_ref": attachment_ref, "media_type": kind, "status": "saved",
                            "storage_path": object_path, "mime_type": mime,
                            "file_size_bytes": size, "checksum_sha256": digest,
                            "metadata": {**meta, "source": "facebook_rendered_media"},
                        }
                        if existing_rows:
                            await asyncio.to_thread(rest_request, f"{supabase_url}/rest/v1/source_import_attachments?id=eq.{existing_rows[0]['id']}", anon_key, token, "PATCH", {**attachment, "status": "saved"})
                        else:
                            await asyncio.to_thread(rest_request, f"{supabase_url}/rest/v1/source_import_attachments", anon_key, token, "POST", attachment)
                        return {"type": kind, "path": object_path, "mimeType": mime, "size": size, "sha256": digest}
                    except Exception as exc:
                        message = str(exc)[:160]
                        failed_ref = hashlib.sha256(media_url.encode()).hexdigest()
                        failed_row = {
                            "owner_id": owner_id, "source_post_id": source_id,
                            "attachment_ref": failed_ref, "media_type": kind, "status": "failed",
                            "error_message": message, "metadata": {"source": "facebook_rendered_media"},
                        }
                        try:
                            await asyncio.to_thread(rest_request, f"{supabase_url}/rest/v1/source_import_attachments", anon_key, token, "POST", failed_row)
                        except Exception:
                            pass
                        return {"error": message, "type": kind}
            transferred = await asyncio.gather(*(transfer(item) for item in unique))
            for item in transferred:
                if "error" in item: failures.append(item)
                else: results.append(item)

            facts = extract_facts(text)
            snapshot = {
                "import_method": retrieval_method,
                "author_title": author, "author_id": author_id, "facebook_post_id": extracted.get("facebook_post_id"), "post_timestamp": extracted.get("timestamp"),
                "engagement": extracted.get("engagement", {}),
                "media_discovered": len(unique) + len(unsupported), "media_saved": len(results),
                "media_failed": len(failures), "media_skipped": len(unsupported),
            }
            patch = {
                "original_caption": text[:20000] or None,
                "source_author_name": author or None,
                "source_author_id": str(author_id) if author_id else None,
                "extracted_fields": facts,
                "source_snapshot": snapshot,
                "import_status": "completed" if unique and not failures and not unsupported else "partial",
                "import_error": "; ".join(x["error"] for x in failures + unsupported)[:1000] if failures or unsupported else (None if unique else "No downloadable media was exposed in the rendered post."),
                "last_imported_at": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(),
            }
            if str(extracted.get("timestamp", "")).isdigit():
                patch["source_published_at"] = __import__("datetime").datetime.fromtimestamp(int(extracted["timestamp"]), __import__("datetime").timezone.utc).isoformat()
            await asyncio.to_thread(rest_request, f"{supabase_url}/rest/v1/source_posts?id=eq.{source_id}", anon_key, token, "PATCH", patch)
            return {"status": patch["import_status"], "caption": text, "author": author, "facts": facts,
                    "media": results, "failedMedia": failures, "skippedMedia": unsupported, "discovered": len(unique) + len(unsupported)}
        finally:
            await context.close()


def parse_post_reference(source_url: str):
    """Return (kind, id) for GraphQL-capable Facebook post URL variants."""
    parsed = urlparse(source_url)
    path = parsed.path or ""
    pfbid = re.search(r"(pfbid[A-Za-z0-9]+)", path + "?" + parsed.query, re.I)
    if pfbid:
        return "pfbid", pfbid.group(1)
    media_path = bool(re.search(r"/(?:photos?|reels?|videos?|watch)(?:/|\\.|$)", path, re.I))
    for key in ("story_fbid", "fbid", "v", "id"):
        value = next((v for k, v in parse_qsl(parsed.query) if k == key), None)
        if value and value.isdigit():
            return ("media" if media_path else "post"), value
    patterns = [
        (r"/(?:posts|permalink)/(\d+)", "post"),
        (r"/(?:reels?|videos?)/(\d+)", "media"),
        (r"/watch/(\d+)", "media"),
    ]
    for pattern, kind in patterns:
        match = re.search(pattern, path, re.I)
        if match:
            return kind, match.group(1)
    return None, None


def extract_graphql_post(source_url: str, cookies: list[dict], user_agent: str):
    """Use the open-source GraphQL extractor with the owner's current browser session.

    Cookie JSON exists only in a restrictive temporary file and is deleted before return.
    The library's operation/token state stays in the private local browser profile.
    """
    cookie_path = None
    session = None
    try:
        from facebook_gql_scraper import FacebookContext, MediaPost, Post
        PROFILE.mkdir(parents=True, exist_ok=True)
        cookie_payload = [{"name": item.get("name"), "value": item.get("value")} for item in cookies if item.get("name") and item.get("value")]
        if cookie_payload:
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", prefix=".postloom-cookies-", suffix=".json", dir=PROFILE, delete=False) as target:
                cookie_path = target.name
                json.dump(cookie_payload, target)
            try: os.chmod(cookie_path, 0o600)
            except OSError: pass
        state_path = PROFILE / "graphql-state.json"
        if state_path.exists():
            try: os.chmod(state_path, 0o600)
            except OSError: pass
        ctx = FacebookContext(
            cookies_file=cookie_path,
            state_file=str(state_path),
            user_agent=user_agent, quiet=True, debug=False,
        )
        session = ctx.session
        original_request = session.request
        def request_with_timeout(*args, **kwargs):
            kwargs.setdefault("timeout", 20)
            return original_request(*args, **kwargs)
        session.request = request_with_timeout

        kind, identifier = parse_post_reference(source_url)
        if not identifier:
            return None
        if kind == "pfbid":
            post = Post.from_pfbid(ctx, pfbid=identifier)
            media_post = None
        elif kind == "media":
            media_post = MediaPost.from_media_post_id(ctx, media_post_id=identifier)
            post = media_post.post
        else:
            post = Post.from_post_id(ctx, post_id=identifier)
            media_post = None

        text_value = (getattr(post, "text", None) if post else None) or (getattr(media_post, "text", None) if media_post else None) or ""
        owner = (getattr(post, "owner", None) if post else None) or (getattr(media_post, "owner", None) if media_post else None)
        author = getattr(owner, "display_name", None) if owner else None
        timestamp = (getattr(post, "creation_time", None) if post else None) or (getattr(media_post, "creation_time", None) if media_post else None)
        title = getattr(post, "title", None) if post else None
        author_id = getattr(owner, "id", None) if owner else None
        facebook_post_id = getattr(post, "id", None) if post else getattr(media_post, "id", None)
        engagement = {
            "reactions": getattr(post, "reaction_count", None) if post else getattr(media_post, "reaction_count", None),
            "shares": getattr(post, "share_count", None) if post else getattr(media_post, "share_count", None),
            "comments": getattr(post, "comments_count", None) if post else getattr(media_post, "comments_count", None),
        }
        images, videos = [], []

        def add_media(media):
            if not media: return
            image_url = getattr(media, "image_url", None)
            video_url = getattr(media, "video_url", None)
            if image_url: images.append({"url": image_url, "width": 0, "height": 0, "alt": ""})
            if video_url: videos.append({"url": video_url, "poster": getattr(media, "thumbnail_image_url", None) or ""})

        if media_post:
            add_media(getattr(media_post, "media", None))
        if post:
            if (getattr(post, "media_posts_count", 0) or 0) > 0:
                for item in post.get_media_posts():
                    add_media(getattr(item, "media", None))
                    if len(images) + len(videos) >= 80: break
            for attachment in getattr(post, "attachments", []):
                add_media(attachment)
        return {
            "text": text_value, "title": title or author or "", "author": author,
            "author_id": author_id, "facebook_post_id": facebook_post_id, "engagement": engagement,
            "timestamp": str(timestamp) if timestamp else None,
            "images": images, "videos": videos, "method": "facebook_graphql",
        }
    except Exception:
        # GraphQL operation IDs/session state can change; rendered DOM is the safe fallback.
        return None
    finally:
        if session:
            try: session.close()
            except Exception: pass
        if cookie_path:
            try: os.unlink(cookie_path)
            except OSError: pass


def extract_facts(text: str) -> dict:
    def num(pattern):
        m = re.search(pattern, text, re.I)
        if not m: return None
        try: return float(m.group(1).replace(",", ""))
        except ValueError: return None
    price = re.search(r"(?:₱|PHP\s?)([\d,]+(?:\.\d{1,2})?)|(?:\$|USD\s?)([\d,]+(?:\.\d{1,2})?)", text, re.I)
    loc = re.search(r"(?:location|address|located at)\s*[:\-]?\s*([^\n\r]{3,120})", text, re.I)
    return {
        "price": (price.group(1) or price.group(2)).replace(",", "") if price else None,
        "currency": ("PHP" if price.group(1) else "USD") if price else None,
        "bedrooms": num(r"(\d{1,2})\s*(?:bedrooms?|beds?|br)\b"),
        "bathrooms": num(r"(\d{1,2})\s*(?:bathrooms?|baths?|ba)\b"),
        "floorAreaSqm": num(r"(?:floor area|fa)\s*[:\-]?\s*([\d,]+(?:\.\d+)?)"),
        "lotAreaSqm": num(r"(?:lot area|la)\s*[:\-]?\s*([\d,]+(?:\.\d+)?)"),
        "location": loc.group(1).strip() if loc else None,
    }


IMPORT_LOCK = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        # Avoid URLs, headers, cookies, authorization values and request bodies.
        print("Postloom worker:", fmt % args)

    def do_OPTIONS(self):
        safe_json(self, 204, {})

    def do_GET(self):
        if self.path == "/health":
            safe_json(self, 200, {"ok": True, "worker": "postloom-facebook-local", "version": "1.0.0"})
        else:
            safe_json(self, 404, {"error": "not_found"})

    def do_POST(self):
        if self.path != "/import":
            safe_json(self, 404, {"error": "not_found"}); return
        origin = self.headers.get("Origin", "")
        if origin not in ("http://localhost:5173", "http://127.0.0.1:5173", "https://postloom-ashen.vercel.app", "https://postloom-4f0.pages.dev"):
            safe_json(self, 403, {"error": "origin_not_allowed"}); return
        data = None
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 128 * 1024:
                raise ValueError("invalid_request_size")
            data = json.loads(self.rfile.read(length))
            with IMPORT_LOCK:
                result = asyncio.run(extract_and_store(data))
            safe_json(self, 200, result)
        except Exception as exc:
            message = str(exc)[:500]
            supabase_host = (urlparse(str(data.get("supabaseUrl", ""))).hostname or "").lower() if isinstance(data, dict) else ""
            if isinstance(data, dict) and (supabase_host.endswith(".supabase.co") or supabase_host.endswith(".supabase.in")) and ID_RE.fullmatch(str(data.get("sourcePostId", ""))) and data.get("anonKey") and data.get("accessToken"):
                safe_message = "Facebook did not expose this post to the signed-in browser session." if "rendered" in message.lower() or "accessible" in message.lower() else message[:300]
                try:
                    patch = {"import_status": "failed", "import_error": safe_message}
                    rest_request(f"{data['supabaseUrl'].rstrip('/')}/rest/v1/source_posts?id=eq.{data['sourcePostId']}", data["anonKey"], data["accessToken"], "PATCH", patch)
                except Exception:
                    pass
            safe_json(self, 400 if isinstance(exc, ValueError) else 502, {"error": message})


if __name__ == "__main__":
    # GraphQL state, temporary cookie files and streamed media use owner-only permissions.
    try: os.umask(0o077)
    except (AttributeError, OSError): pass
    print(f"Postloom Facebook worker listening on http://{HOST}:{PORT}")
    print("First import opens a visible browser. Sign in manually; the local profile stores the session.")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
