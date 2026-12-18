import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const hosts = new Set(["facebook.com","www.facebook.com","m.facebook.com","web.facebook.com","fb.watch","www.fb.watch"]);
const appOrigins = new Set(["https://postloom-ashen.vercel.app", "https://postloom-4f0.pages.dev"]);
const configuredOrigin = Deno.env.get("APP_ORIGIN");
if (configuredOrigin) appOrigins.add(configuredOrigin);

function cors(req: Request): Record<string,string> {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": appOrigins.has(origin) ? origin : "https://postloom-4f0.pages.dev",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
    "Access-Control-Max-Age": "86400",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function normalize(input: unknown): string {
  if (typeof input !== "string" || input.length > 2048) throw new Error("invalid_source_url");
  let url: URL;
  try { url = new URL(input.trim()); } catch { throw new Error("invalid_source_url"); }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (url.protocol !== "https:" || url.username || url.password || url.port || !hosts.has(host)) throw new Error("unsupported_source_url");
  if (url.searchParams.has("u") && /\/l\.php$/i.test(url.pathname)) throw new Error("redirect_url_not_allowed");
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) if (!["story_fbid","fbid","v","id"].includes(key)) url.searchParams.delete(key);
  return url.toString();
}

Deno.serve(async (req: Request) => {
  const headers = cors(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return Response.json({ error: "method_not_allowed" }, { status: 405, headers });
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_ANON_KEY");
    const authorization = req.headers.get("Authorization");
    if (!url || !key) throw new Error("server_not_configured");
    if (!authorization?.startsWith("Bearer ")) return Response.json({ error: "unauthorized" }, { status: 401, headers });
    const client = createClient(url, key, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
    const { data: user, error: authError } = await client.auth.getUser();
    if (authError || !user.user) return Response.json({ error: "unauthorized" }, { status: 401, headers });
    const body = await req.json();
    const sourceUrl = normalize(body?.sourceUrl);
    const caption = typeof body?.originalCaption === "string" ? body.originalCaption.slice(0, 20000) : null;

    const { data: existing, error: lookupError } = await client.from("source_posts")
      .select("id,source_url,import_status,permission_status,original_caption,created_at")
      .eq("platform", "facebook").eq("source_url", sourceUrl).maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) {
      const update: Record<string, unknown> = { last_seen_at: new Date().toISOString() };
      if (!existing.original_caption && caption) update.original_caption = caption;
      const { data: refreshed, error: updateError } = await client.from("source_posts")
        .update(update).eq("id", existing.id)
        .select("id,source_url,import_status,permission_status,original_caption,created_at").single();
      if (updateError) throw updateError;
      return Response.json({ sourcePost: refreshed, duplicate: true, directImport: "local_worker" }, { status: 200, headers: { ...headers, "Content-Type": "application/json" } });
    }

    const { data: sourcePost, error } = await client.from("source_posts").insert({
      source_url: sourceUrl, platform: "facebook", original_caption: caption,
      import_status: "not_started", permission_status: "unknown",
      source_snapshot: { import_method: "local_playwright_worker", retrieval_state: "pending" },
    }).select("id,source_url,import_status,permission_status,original_caption,created_at").single();
    if (error) throw error;
    return Response.json({ sourcePost, duplicate: false, directImport: "local_worker" }, { status: 201, headers: { ...headers, "Content-Type": "application/json" } });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "request_failed";
    const status = message === "unauthorized" ? 401 : ["invalid_source_url","unsupported_source_url","redirect_url_not_allowed"].includes(message) ? 400 : 500;
    return Response.json({ error: message }, { status, headers: { ...headers, "Content-Type": "application/json" } });
  }
});
