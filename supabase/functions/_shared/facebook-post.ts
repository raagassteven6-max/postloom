export type FacebookMediaCandidate = { url: string; mediaType: "image" | "video" };

function decodeHtml(value: string): string {
  return value.replace(/&amp;/gi, "&").replace(/&#x27;|&#39;/gi, "'")
    .replace(/&quot;/gi, '"').replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/\\u0026/gi, "&").replace(/\\u003d/gi, "=").replace(/\\\//g, "/");
}
function metaValues(html: string, keys: string[]): string[] {
  const values: string[] = [];
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const attr = (name: string) => tag.match(new RegExp("\\b" + name + "\\s*=\\s*(['\"])(.*?)\\1", "i"))?.[2] ?? null;
    const key = (attr("property") ?? attr("name") ?? "").toLowerCase();
    if (keys.includes(key)) { const value = attr("content"); if (value) values.push(decodeHtml(value)); }
  }
  return values;
}
function normalizeMediaUrl(raw: string): URL | null {
  try {
    const url = new URL(decodeHtml(raw).replace(/\\\//g, "/"));
    if (url.protocol !== "https:" || !/(^|\.)fbcdn\.net$/i.test(url.hostname)) return null;
    return url;
  } catch { return null; }
}
function collectAttachmentMedia(value: unknown, output: FacebookMediaCandidate[], seen: Set<string>, depth = 0): void {
  if (depth > 18 || value == null) return;
  if (Array.isArray(value)) { for (const item of value) collectAttachmentMedia(item, output, seen, depth + 1); return; }
  if (typeof value !== "object") return;
  const object = value as Record<string, unknown>;
  for (const [key, child] of Object.entries(object)) {
    const normalized = key.toLowerCase();
    if (typeof child === "string" && /^(uri|url|playable_url|browser_native_sd_url|browser_native_hd_url|image_uri|thumbnail_uri)$/.test(normalized)) {
      const url = normalizeMediaUrl(child);
      if (!url) continue;
      const video = /video|playable|native_sd|native_hd/i.test(normalized) || /\.(mp4|mov)(?:$|[?#])/i.test(url.pathname);
      const identity = url.hostname + url.pathname;
      if (!seen.has(identity)) { seen.add(identity); output.push({ url: url.toString(), mediaType: video ? "video" : "image" }); }
    } else if (child && typeof child === "object") collectAttachmentMedia(child, output, seen, depth + 1);
  }
}
function postIdFromUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const pathMatch = url.pathname.match(/\/(?:posts|videos|reel)\/(\d+)/i);
    if (pathMatch) return pathMatch[1] ?? null;
    for (const key of ["story_fbid", "fbid", "v"]) {
      const id = url.searchParams.get(key);
      if (id && /^\d{6,}$/.test(id)) return id;
    }
    const permalink = /permalink\.php$/i.test(url.pathname) ? url.searchParams.get("story_fbid") : null;
    return permalink && /^\d{6,}$/.test(permalink) ? permalink : null;
  } catch { return null; }
}
function nodeMatchesPost(value: Record<string, unknown>, postId: string): boolean {
  for (const key of ["post_id", "story_fbid", "legacy_fbid", "feedback_id", "id"]) {
    const raw = value[key];
    if (typeof raw === "string" || typeof raw === "number") {
      const candidate = String(raw);
      if (candidate === postId || candidate.endsWith("_" + postId)) return true;
    }
  }
  return false;
}
function collectMatchingPostAttachments(value: unknown, postId: string, output: FacebookMediaCandidate[], seen: Set<string>, depth = 0): void {
  if (depth > 24 || value == null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) collectMatchingPostAttachments(item, postId, output, seen, depth + 1);
    return;
  }
  const object = value as Record<string, unknown>;
  if (nodeMatchesPost(object, postId)) {
    for (const [key, child] of Object.entries(object)) {
      if (/^(attachments|story_attachment|attached_media)$/i.test(key)) collectAttachmentMedia(child, output, seen);
    }
  }
  for (const [key, child] of Object.entries(object)) {
    if (child && typeof child === "object" && !/^(profile_picture|actor|owner|author|actors)$/i.test(key)) {
      collectMatchingPostAttachments(child, postId, output, seen, depth + 1);
    }
  }
}
function objectCaption(value: Record<string, unknown>): string {
  for (const key of ["message", "post_text", "text"]) {
    const child = value[key];
    if (typeof child === "string" && child.trim()) return child.trim();
    if (child && typeof child === "object") {
      const text = (child as Record<string, unknown>).text;
      if (typeof text === "string" && text.trim()) return text.trim();
    }
  }
  return "";
}
function collectCaptionMatchedAttachments(value: unknown, caption: string, output: FacebookMediaCandidate[], seen: Set<string>, depth = 0): void {
  if (depth > 24 || value == null || typeof value !== "object") return;
  if (Array.isArray(value)) { for (const item of value) collectCaptionMatchedAttachments(item, caption, output, seen, depth + 1); return; }
  const object = value as Record<string, unknown>;
  if (objectCaption(object) === caption) {
    for (const [key, child] of Object.entries(object)) if (/^(attachments|story_attachment|attached_media)$/i.test(key)) collectAttachmentMedia(child, output, seen);
  }
  for (const [key, child] of Object.entries(object)) if (child && typeof child === "object" && !/^(profile_picture|actor|owner|author|actors)$/i.test(key)) collectCaptionMatchedAttachments(child, caption, output, seen, depth + 1);
}
function captionFromObject(value: unknown, depth = 0): string {
  if (depth > 16 || value == null || typeof value !== "object") return "";
  if (Array.isArray(value)) { for (const item of value) { const found = captionFromObject(item, depth + 1); if (found) return found; } return ""; }
  const object = value as Record<string, unknown>;
  for (const key of ["message", "post_text", "text"]) {
    const child = object[key];
    if (typeof child === "string" && child.trim()) return child.trim();
    if (child && typeof child === "object") {
      const text = (child as Record<string, unknown>).text;
      if (typeof text === "string" && text.trim()) return text.trim();
    }
  }
  for (const [key, child] of Object.entries(object)) {
    if (/^(attachments|actors|feedback|owner|author|profile_picture)$/i.test(key)) continue;
    if (child && typeof child === "object") { const found = captionFromObject(child, depth + 1); if (found) return found; }
  }
  return "";
}
export function extractFacebookPost(html: string, resolvedPostUrl: string): {
  caption: string; author: string | null; media: FacebookMediaCandidate[];
} {
  const captions = metaValues(html, ["og:description", "description", "twitter:description"]);
  let caption = captions.find(value => value.trim().length > 0) ?? "";
  const author = metaValues(html, ["og:title", "twitter:title"])[0] ?? null;
  const media: FacebookMediaCandidate[] = [];
  const seen = new Set<string>();
  const canonical = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i)?.[1]
    ?? metaValues(html, ["og:url"])[0]
    ?? resolvedPostUrl;
  const postId = postIdFromUrl(resolvedPostUrl) ?? postIdFromUrl(canonical);
  // Parse JSON script payloads and only collect URLs below post attachment containers.
  for (const block of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    const source = decodeHtml(block[1] ?? "").trim();
    if (!source || source.length > 4_000_000) continue;
    const candidates = [source];
    const first = source.indexOf("{"), last = source.lastIndexOf("}");
    if (first >= 0 && last > first) candidates.push(source.slice(first, last + 1));
    for (const candidate of candidates) {
      try {
        const data = JSON.parse(candidate);
        if (postId) collectMatchingPostAttachments(data, postId, media, seen);
        if (!caption) caption = captionFromObject(data);
      } catch { /* Facebook may embed JavaScript around JSON payloads. */ }
    }
  }
  // Share short-links may resolve without a numeric story ID. Bind media only
  // to the structured object carrying the exact page caption in that case.
  if (media.length === 0 && caption) {
    for (const block of html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)) {
      const source = decodeHtml(block[1] ?? "").trim();
      if (!source || source.length > 4_000_000) continue;
      const first = source.indexOf("{"), last = source.lastIndexOf("}");
      const candidates = [source];
      if (first >= 0 && last > first) candidates.push(source.slice(first, last + 1));
      for (const candidate of candidates) { try { collectCaptionMatchedAttachments(JSON.parse(candidate), caption, media, seen); } catch { /* Non-JSON script. */ } }
    }
  }
  return { caption, author, media };
}
