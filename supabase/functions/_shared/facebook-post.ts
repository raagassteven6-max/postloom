export type FacebookMediaCandidate = { url: string; mediaType: "image" | "video" };

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/gi, "&").replace(/&#x27;|&#39;/gi, "'")
    .replace(/&quot;/gi, '"').replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/\\u0026/gi, "&").replace(/\\u003d/gi, "=")
    .replace(/\\\//g, "/");
}

function metaValues(html: string, keys: string[]): string[] {
  const values: string[] = [];
  for (const match of html.matchAll(/<meta\\b[^>]*>/gi)) {
    const tag = match[0];
    const attr = (name: string) => tag.match(new RegExp("\\\\b" + name + "\\\\s*=\\\\s*(['\\\"])(.*?)\\\\1", "i"))?.[2] ?? null;
    const key = (attr("property") ?? attr("name") ?? "").toLowerCase();
    if (keys.includes(key)) {
      const value = attr("content");
      if (value) values.push(decodeHtml(value));
    }
  }
  return values;
}

function normalizeMediaUrl(raw: string): URL | null {
  try {
    const url = new URL(decodeHtml(raw).replace(/\\\\\\//g, "/"));
    if (url.protocol !== "https:" || !/(^|\\.)fbcdn\\.net$/i.test(url.hostname)) return null;
    return url;
  } catch { return null; }
}

export function extractFacebookPost(html: string): {
  caption: string;
  author: string | null;
  media: FacebookMediaCandidate[];
} {
  const captions = metaValues(html, ["og:description", "description", "twitter:description"]);
  let caption = captions.find(value => value.trim().length > 0) ?? "";
  if (!caption) {
    const ldJson = [...html.matchAll(/<script[^>]+type=["']application\\/ld\\+json["'][^>]*>([\\s\\S]*?)<\\/script>/gi)];
    for (const block of ldJson) {
      try {
        const data = JSON.parse(block[1]);
        const desc = typeof data.description === "string" ? data.description : "";
        if (desc) { caption = desc; break; }
      } catch { /* Ignore malformed embedded JSON. */ }
    }
  }
  const author = metaValues(html, ["og:title", "twitter:title"])[0] ?? null;
  const candidates: FacebookMediaCandidate[] = [];
  const add = (raw: string, mediaType: "image" | "video") => {
    const url = normalizeMediaUrl(raw);
    if (!url) return;
    candidates.push({ url: url.toString(), mediaType });
  };

  for (const value of metaValues(html, ["og:image", "og:image:url", "twitter:image", "twitter:image:src"])) add(value, "image");
  for (const value of metaValues(html, ["og:video", "og:video:url", "og:video:secure_url"])) add(value, "video");

  // Facebook embeds carousel attachments and playable media in escaped page-state JSON,
  // not only in Open Graph tags. Inspect those embedded references as well.
  const decoded = decodeHtml(html).replace(/\\\\\\//g, "/");
  const urlPattern = /https?:\\/\\/[^"'\\s<>\\\\]+/gi;
  for (const match of decoded.matchAll(urlPattern)) {
    const raw = match[0].replace(/[),;]+$/, "");
    if (!/(^|\\.)fbcdn\\.net/i.test(new URL(raw).hostname)) continue;
    const index = match.index ?? 0;
    const context = decoded.slice(Math.max(0, index - 280), Math.min(decoded.length, index + raw.length + 280)).toLowerCase();
    const isVideo = /playable_url|video_url|\\bvideo\\b|\\.mp4(?:[?&]|$)/i.test(context);
    const isPhoto = /photo|image|\\.jpe?g|\\.png|\\.webp/i.test(context);
    if (isVideo || isPhoto) add(raw, isVideo ? "video" : "image");
  }

  // Signed CDN URLs can differ while pointing at the same underlying asset.
  const unique = new Map<string, FacebookMediaCandidate>();
  for (const item of candidates) {
    const parsed = new URL(item.url);
    const key = parsed.hostname + parsed.pathname;
    const prior = unique.get(key);
    if (!prior || item.mediaType === "video") unique.set(key, item);
  }
  return { caption, author, media: [...unique.values()].slice(0, 12) };
}
