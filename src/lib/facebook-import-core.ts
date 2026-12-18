export type FacebookPostKind = "post" | "photo" | "video" | "reel" | "watch" | "share" | "story" | "unknown";

export interface NormalizedFacebookSource {
  inputUrl: string;
  canonicalUrl: string;
  host: string;
  kind: FacebookPostKind;
  postId: string | null;
  shareCode: string | null;
}

/** Normalize only known Facebook URL forms. This does not fetch or authorize content. */
export function normalizeFacebookSourceUrl(input: string): NormalizedFacebookSource {
  if (typeof input !== "string" || input.trim().length === 0 || input.length > 2048) {
    throw new Error("invalid_source_url");
  }
  let url: URL;
  try { url = new URL(input.trim()); } catch { throw new Error("invalid_source_url"); }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const allowed = new Set(["facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.watch", "www.fb.watch"]);
  if (url.protocol !== "https:" || !allowed.has(host) || url.username || url.password || url.port) {
    throw new Error("unsupported_source_url");
  }
  if (/\/l\.php$/i.test(url.pathname) || url.searchParams.has("u")) throw new Error("redirect_url_not_allowed");

  const path = url.pathname.replace(/\/+$/, "") || "/";
  let kind: FacebookPostKind = "unknown";
  let postId: string | null = null;
  let shareCode: string | null = null;
  const patterns: Array<[RegExp, FacebookPostKind]> = [
    [/\/posts\/([A-Za-z0-9._-]+)/i, "post"],
    [/\/groups\/[^/]+\/posts\/([A-Za-z0-9._-]+)/i, "post"],
    [/\/photo(?:\.php)?$/i, "photo"],
    [/\/photos\/[^/]+\/([A-Za-z0-9._-]+)/i, "photo"],
    [/\/videos\/([A-Za-z0-9._-]+)/i, "video"],
    [/\/reel\/([A-Za-z0-9._-]+)/i, "reel"],
    [/\/watch\/?$/i, "watch"],
    [/\/share\/([pv])\/([A-Za-z0-9_-]+)/i, "share"],
    [/\/story\.php$/i, "story"]
  ];
  for (const [pattern, candidate] of patterns) {
    const match = path.match(pattern);
    if (!match) continue;
    kind = candidate;
    if (candidate === "share") shareCode = match[2] ?? null;
    else postId = match[1] ?? url.searchParams.get("fbid") ?? url.searchParams.get("v") ?? url.searchParams.get("story_fbid");
    break;
  }
  if (host.endsWith("fb.watch")) { kind = "video"; shareCode = path.slice(1) || null; }
  if (kind === "photo") postId = url.searchParams.get("fbid") ?? postId;
  if (kind === "watch") postId = url.searchParams.get("v");
  if (kind === "story") postId = url.searchParams.get("story_fbid") ?? url.searchParams.get("id");
  if (kind === "unknown" && /\/share\//i.test(path)) kind = "share";

  const canonical = new URL(url.origin + path);
  if (postId && kind === "photo") canonical.searchParams.set("fbid", postId);
  if (postId && kind === "watch") canonical.searchParams.set("v", postId);
  if (postId && kind === "story") {
    canonical.searchParams.set("story_fbid", postId);
    const id = url.searchParams.get("id");
    if (id) canonical.searchParams.set("id", id);
  }
  return { inputUrl: input.trim(), canonicalUrl: canonical.toString(), host, kind, postId, shareCode };
}

export interface PropertyFacts {
  price: string | null;
  currency: "PHP" | "USD" | null;
  bedrooms: number | null;
  bathrooms: number | null;
  floorAreaSqm: number | null;
  lotAreaSqm: number | null;
  location: string | null;
}

/** Conservative text extraction. Values remain suggestions for owner review, never overwrite confirmed fields. */
export function extractPropertyFacts(text: string): PropertyFacts {
  const source = text.slice(0, 20000);
  const number = (pattern: RegExp): number | null => {
    const match = source.match(pattern);
    if (!match) return null;
    const value = Number((match[1] ?? "").replace(/,/g, ""));
    return Number.isFinite(value) && value >= 0 ? value : null;
  };
  const priceMatch = source.match(/(?:₱|PHP\s?)([\d,]+(?:\.\d{1,2})?)|(?:\$|USD\s?)([\d,]+(?:\.\d{1,2})?)/i);
  const priceValue = priceMatch?.[1] ?? priceMatch?.[2] ?? null;
  const currency = priceValue === null ? null : priceMatch?.[1] ? "PHP" : "USD";
  const price = priceValue?.replace(/,/g, "") ?? null;
  const locationMatch = source.match(/(?:location|address|located at)\s*[:\-]?\s*([^\n\r]{3,120})/i);
  return {
    price, currency,
    bedrooms: number(/(?:\b|\s)(\d{1,2})\s*(?:bedrooms?|beds?|br)\b/i),
    bathrooms: number(/(?:\b|\s)(\d{1,2})\s*(?:bathrooms?|baths?|ba)\b/i),
    floorAreaSqm: number(/(?:floor area|floor area\s*[:\-]?|fa)\s*[:\-]?\s*([\d,]+(?:\.\d+)?)/i),
    lotAreaSqm: number(/(?:lot area|lot area\s*[:\-]?|la)\s*[:\-]?\s*([\d,]+(?:\.\d+)?)/i),
    location: locationMatch?.[1]?.trim() ?? null
  };
}
