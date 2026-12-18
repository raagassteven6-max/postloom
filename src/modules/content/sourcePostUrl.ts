const FACEBOOK_HOSTS = new Set(["facebook.com","www.facebook.com","m.facebook.com","web.facebook.com","fb.watch","www.fb.watch"]);
export type ResolvedFacebookUrl = { canonicalUrl: string; host: string; path: string; postId: string | null; kind: "post" | "watch" | "permalink" | "unsupported" };

/** Validate and normalize a URL; never fetch it or follow redirects. */
export function resolveFacebookSourceUrl(input: string): ResolvedFacebookUrl {
  if (typeof input !== "string" || input.length > 2048) throw new Error("Enter a Facebook URL no longer than 2,048 characters.");
  let url: URL;
  try { url = new URL(input.trim()); } catch { throw new Error("Enter a complete HTTPS Facebook URL."); }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (url.protocol !== "https:" || url.username || url.password || url.port || !FACEBOOK_HOSTS.has(host)) throw new Error("Only HTTPS URLs on supported Facebook domains are accepted.");
  if (url.searchParams.has("u") && /\/l\.php$/i.test(url.pathname)) throw new Error("Redirect URLs are not accepted; paste the original post URL.");
  const path = url.pathname.replace(/\/{2,}/g, "/").replace(/\/$/, "") || "/";
  const postId = url.searchParams.get("story_fbid") || url.searchParams.get("fbid") || path.match(/\/(?:posts|videos|reel|reels)\/([0-9]{5,})/i)?.[1] || url.searchParams.get("v");
  const kind: ResolvedFacebookUrl["kind"] = /\/watch\/?$/i.test(path) || host.includes("fb.watch") ? "watch" : /\/permalink\.php$/i.test(path) ? "permalink" : postId ? "post" : "unsupported";
  const canonical = new URL(url.origin + path);
  for (const key of ["story_fbid","fbid","v","id"]) { const value = url.searchParams.get(key); if (value && /^[0-9]{5,}$/.test(value)) canonical.searchParams.set(key, value); }
  return { canonicalUrl: canonical.toString(), host, path, postId: postId && /^[0-9]{5,}$/.test(postId) ? postId : null, kind };
}

export type ExtractedPropertyFacts = { priceText?: string; bedrooms?: number; bathrooms?: number; floorAreaSqm?: number; lotAreaSqm?: number };
/** Deterministic hints only; absent facts remain absent. */
export function extractPropertyFacts(caption: string): ExtractedPropertyFacts {
  const text = caption.slice(0, 20000); const facts: ExtractedPropertyFacts = {};
  const price = text.match(/(?:₱|PHP\s?)(?:\s?[\d,]+(?:\.\d{1,2})?)/i); if (price) facts.priceText = price[0].trim();
  const beds = text.match(/(\d{1,2})\s*(?:br|bedrooms?|beds?)\b/i); if (beds) facts.bedrooms = Number(beds[1] ?? "");
  const baths = text.match(/(\d{1,2})\s*(?:ba|bathrooms?|baths?)\b/i); if (baths) facts.bathrooms = Number(baths[1] ?? "");
  const floor = text.match(/([\d,.]+)\s*(?:sqm|sq\.?\s*m)\s*(?:floor|floor\s*area)/i); if (floor) facts.floorAreaSqm = Number((floor[1] ?? "").replace(/,/g, ""));
  const lot = text.match(/([\d,.]+)\s*(?:sqm|sq\.?\s*m)\s*(?:lot|lot\s*area)/i); if (lot) facts.lotAreaSqm = Number((lot[1] ?? "").replace(/,/g, ""));
  return facts;
}
