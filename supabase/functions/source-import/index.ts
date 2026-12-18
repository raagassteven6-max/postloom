import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const hosts = new Set(["facebook.com","www.facebook.com","m.facebook.com","web.facebook.com","fb.watch","www.fb.watch"]);
const appOrigins = new Set(["https://postloom-ashen.vercel.app"]);
const configuredOrigin = Deno.env.get("APP_ORIGIN");
if (configuredOrigin) appOrigins.add(configuredOrigin);
function cors(req: Request): Record<string,string> {
  const origin=req.headers.get("Origin") ?? "";
  return {"Access-Control-Allow-Origin":appOrigins.has(origin)?origin:"https://postloom-ashen.vercel.app","Access-Control-Allow-Headers":"authorization, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
}
function normalize(input: unknown): string {
  if (typeof input !== "string" || input.length > 2048) throw new Error("invalid_source_url");
  let u: URL; try { u = new URL(input.trim()); } catch { throw new Error("invalid_source_url"); }
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (u.protocol !== "https:" || u.username || u.password || u.port || !hosts.has(host)) throw new Error("unsupported_source_url");
  if (u.searchParams.has("u") && /\/l\.php$/i.test(u.pathname)) throw new Error("redirect_url_not_allowed");
  u.hash = ""; for (const k of [...u.searchParams.keys()]) if (!["story_fbid","fbid","v","id"].includes(k)) u.searchParams.delete(k);
  return u.toString();
}
Deno.serve(async (req: Request) => {
  const headers=cors(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return Response.json({error:"method_not_allowed"},{status:405,headers});
  try {
    const url=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_ANON_KEY"), auth=req.headers.get("Authorization");
    if (!url || !key) throw new Error("server_not_configured");
    if (!auth?.startsWith("Bearer ")) return Response.json({error:"unauthorized"},{status:401,headers});
    const client=createClient(url,key,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
    const {data:user,error:authError}=await client.auth.getUser();
    if (authError || !user.user) return Response.json({error:"unauthorized"},{status:401,headers});
    const body=await req.json(); const sourceUrl=normalize(body?.sourceUrl);
    const caption=typeof body?.originalCaption==="string"?body.originalCaption.slice(0,20000):null;
    const {data,error}=await client.from("source_posts").insert({
      source_url:sourceUrl, platform:"facebook", original_caption:caption,
      import_status:"awaiting_authorization", permission_status:"unknown",
      source_snapshot:{import_method:"assisted",direct_meta_import_enabled:false}
    }).select("id,source_url,import_status,permission_status,original_caption,created_at").single();
    if(error) throw error;
    return Response.json({sourcePost:data,directImport:"disabled_until_meta_authorization",nextStep:"Attach creator-supplied or otherwise permitted media using the existing private Media Library."},{status:201,headers:{...headers,"Content-Type":"application/json"}});
  } catch(e) {
    const m=e instanceof Error?e.message:"request_failed";
    const s=m==="unauthorized"?401:["invalid_source_url","unsupported_source_url","redirect_url_not_allowed"].includes(m)?400:500;
    return Response.json({error:m},{status:s,headers:{...headers,"Content-Type":"application/json"}});
  }
});
