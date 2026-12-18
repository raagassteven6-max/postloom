import { extractFacebookPost } from "../_shared/facebook-post.ts";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const hosts = new Set(["facebook.com","www.facebook.com","m.facebook.com","web.facebook.com","fb.watch","www.fb.watch"]);
const appOrigins = new Set(["https://postloom-4f0.pages.dev","https://postloom-ashen.vercel.app"]);
const mediaHosts = [/\.fbcdn\.net$/i];
const MAX_MEDIA = 25 * 1024 * 1024;
const MAX_FILES = 30;

function cors(req: Request): Record<string,string> {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": appOrigins.has(origin) ? origin : "https://postloom-4f0.pages.dev",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400", "Vary": "Origin"
  };
}
function normalize(input: unknown): string {
  if (typeof input !== "string" || input.length > 2048) throw new Error("invalid_source_url");
  let u: URL; try { u = new URL(input.trim()); } catch { throw new Error("invalid_source_url"); }
  const h = u.hostname.toLowerCase().replace(/\.$/, "");
  if (u.protocol !== "https:" || !hosts.has(h) || u.username || u.password || u.port) throw new Error("unsupported_source_url");
  if (/\/l\.php$/i.test(u.pathname) || u.searchParams.has("u")) throw new Error("redirect_url_not_allowed");
  u.hash = ""; return u.toString();
}
function decode(s: string) { return s.replace(/&amp;/g,"&").replace(/&#x27;|&#39;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,"<").replace(/&gt;/g,">"); }
function meta(html: string, key: string): string | null {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag=match[0];
    const attr=(name:string)=>tag.match(new RegExp("\\b"+name+"\\s*=\\s*(['\"])(.*?)\\1","i"))?.[2]??null;
    if ((attr("property")??attr("name"))?.toLowerCase()===key.toLowerCase()) {
      const value=attr("content"); if(value) return decode(value);
    }
  }
  return null;
}
function safeMediaUrl(raw: string): URL | null {
  try {
    const u = new URL(decode(raw));
    if (u.protocol !== "https:" || !mediaHosts.some(r => r.test(u.hostname))) return null;
    return u;
  } catch { return null; }
}
function facts(text: string) {
  const n=(r:RegExp)=>{const m=text.match(r);return m?Number(m[1].replace(/,/g,"")):null;};
  const p=text.match(/(?:₱|PHP\s?)([\d,]+(?:\.\d{1,2})?)|(?:\$|USD\s?)([\d,]+(?:\.\d{1,2})?)/i);
  return {price:p?(p[1]??p[2]).replace(/,/g,""):null,currency:p?(p[1]?"PHP":"USD"):null,
    bedrooms:n(/(\d{1,2})\s*(?:bedrooms?|beds?|br)\b/i),bathrooms:n(/(\d{1,2})\s*(?:bathrooms?|baths?|ba)\b/i),
    floorAreaSqm:n(/(?:floor area|fa)\s*[:\-]?\s*([\d,]+(?:\.\d+)?)/i),
    lotAreaSqm:n(/(?:lot area|la)\s*[:\-]?\s*([\d,]+(?:\.\d+)?)/i),
    location:(text.match(/(?:location|address|located at)\s*[:\-]?\s*([^\n\r]{3,120})/i)?.[1]??null)};
}
Deno.serve(async (req: Request) => {
  const headers=cors(req);
  if(req.method==="OPTIONS") return new Response("ok",{headers});
  if(req.method!=="POST") return Response.json({error:"method_not_allowed"},{status:405,headers});
  let client:any, sourceId:string|undefined;
  try {
    const base=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_ANON_KEY");
    const auth=req.headers.get("Authorization");
    if(!base||!key||!auth?.startsWith("Bearer ")) return Response.json({error:"unauthorized"},{status:401,headers});
    client=createClient(base,key,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
    const {data:authData,error:authError}=await client.auth.getUser();
    if(authError||!authData.user) return Response.json({error:"unauthorized"},{status:401,headers});
    const body=await req.json(), sourceUrl=normalize(body?.sourceUrl);
    const supplied=typeof body?.originalCaption==="string"?body.originalCaption.slice(0,20000):"";
    const {data:existing,error:lookupError}=await client.from("source_posts").select("id,source_url,original_caption").eq("platform","facebook").eq("source_url",sourceUrl).maybeSingle();
    if(lookupError) throw lookupError;
    let source=existing;
    if(source){
      const patch:any={last_seen_at:new Date().toISOString()};
      if(!source.original_caption&&supplied) patch.original_caption=supplied;
      const {data,error}=await client.from("source_posts").update(patch).eq("id",source.id).select("id,source_url,original_caption").single();
      if(error) throw error; source=data;
    } else {
      const {data,error}=await client.from("source_posts").insert({source_url:sourceUrl,platform:"facebook",original_caption:supplied||null,
        import_status:"not_started",permission_status:"unknown",source_snapshot:{import_method:"hosted_public_fetch",retrieval_state:"starting"}})
        .select("id,source_url,original_caption").single();
      if(error) throw error; source=data;
    }
    sourceId=source.id;
    const page=await fetch(sourceUrl,{headers:{"User-Agent":"Mozilla/5.0 (compatible; Postloom/1.0; +https://postloom-4f0.pages.dev)","Accept":"text/html,application/xhtml+xml"},redirect:"follow",signal:AbortSignal.timeout(18000)});
    const finalHost=new URL(page.url).hostname.toLowerCase();
    if(!hosts.has(finalHost)||!page.ok) throw new Error("facebook_unavailable");
    const html=(await page.text()).slice(0,5_000_000);
    if(/login\.php|\/login\//i.test(page.url)||/name=["']login["']|Log in to Facebook/i.test(html.slice(0,250000))) throw new Error("facebook_login_required");
    const extracted=extractFacebookPost(html, page.url);
    const caption=extracted.caption||source.original_caption||supplied||"";
    const author=extracted.author;
    const media=extracted.media.slice(0,MAX_FILES);
    const urls=media.map(item=>item.url);
    const saved:any[]=[], failed:any[]=[];
    for(let i=0;i<urls.length;i++){
      const mediaUrl=urls[i];
      try{
        const normalizedAssetUrl=new URL(mediaUrl); normalizedAssetUrl.search=""; normalizedAssetUrl.hash="";\n        const ref=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(normalizedAssetUrl.hostname+normalizedAssetUrl.pathname)))].map(x=>x.toString(16).padStart(2,"0")).join("");
        const {data:prior,error:priorError}=await client.from("source_import_attachments").select("id,status").eq("source_post_id",sourceId).eq("attachment_ref",ref).limit(1).maybeSingle();
        if(priorError) throw priorError;
        if(prior?.status==="saved"){saved.push({type:media[i]?.mediaType??"image",alreadySaved:true});continue;}
        const response=await fetch(mediaUrl,{headers:{"User-Agent":"Mozilla/5.0"},redirect:"follow",signal:AbortSignal.timeout(20000)});
        const final=new URL(response.url);
        if(!response.ok||!mediaHosts.some(r=>r.test(final.hostname))) throw new Error("media_unavailable");
        const type=(response.headers.get("content-type")||"").split(";")[0].toLowerCase();
        if(!["image/jpeg","image/png","image/webp","video/mp4"].includes(type)) throw new Error("unsupported_media_type");
        const declared=Number(response.headers.get("content-length")||0);
        if(declared>MAX_MEDIA) throw new Error("media_too_large");
        const bytes=new Uint8Array(await response.arrayBuffer());
        if(!bytes.length||bytes.length>MAX_MEDIA) throw new Error("media_too_large");
        const ext=type==="image/jpeg"?"jpg":type==="image/png"?"png":type==="image/webp"?"webp":"mp4";
        const path=authData.user.id+"/"+sourceId+"/"+crypto.randomUUID()+"."+ext;
        const {error:uploadError}=await client.storage.from("postloom-media").upload(path,bytes,{contentType:type,upsert:false});
        if(uploadError) throw uploadError;
        const digest=await crypto.subtle.digest("SHA-256",bytes);
        const checksum=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
        const {error:insertError}=await client.from("source_import_attachments").insert({
          owner_id:authData.user.id,source_post_id:sourceId,attachment_ref:ref,media_type:media[i]?.mediaType ?? (type==="video/mp4"?"video":"image"),
          status:"saved",storage_path:path,file_name:"source-"+(i+1)+"."+ext,mime_type:type,file_size_bytes:bytes.length,
          checksum_sha256:checksum,metadata:{capture_method:"hosted_public_fetch"}
        });
        if(insertError){await client.storage.from("postloom-media").remove([path]);throw insertError;}
        saved.push({type:media[i]?.mediaType ?? (type==="video/mp4"?"video":"image"),size:bytes.length});
      }catch(e){failed.push({error:e instanceof Error?e.message:"media_failed"});}
    }
    const status=failed.length||urls.length===0?"partial":"completed";
    const snapshot={import_method:"hosted_public_fetch",retrieval_state:"finished",media_discovered:urls.length,media_saved:saved.length,media_failed:failed.length,media_skipped:0};
    const {error:updateError}=await client.from("source_posts").update({original_caption:caption||null,source_author_name:author,
      extracted_fields:facts(caption),source_snapshot:snapshot,import_status:status,import_error:urls.length===0?"No downloadable public media was exposed by Facebook.":failed.length?failed.map(x=>x.error).join("; ").slice(0,1000):null,last_imported_at:new Date().toISOString()}).eq("id",sourceId);
    if(updateError) throw updateError;
    return Response.json({sourcePost:{id:sourceId,import_status:status},status,caption,author,media:saved,failedMedia:failed,skippedMedia:[],discovered:urls.length},{headers:{...headers,"Content-Type":"application/json"}});
  }catch(e){
    const code=e instanceof Error?e.message:"import_failed";
    if(client&&sourceId){await client.from("source_posts").update({import_status:code==="facebook_login_required"?"awaiting_authorization":"failed",import_error:code,source_snapshot:{import_method:"hosted_public_fetch",retrieval_state:"failed"}}).eq("id",sourceId);}
    const status=code==="unauthorized"?401:code==="facebook_login_required"?422:400;
    return Response.json({error:code,sourcePost:sourceId?{id:sourceId,import_status:code==="facebook_login_required"?"awaiting_authorization":"failed"}:null},{status,headers:{...headers,"Content-Type":"application/json"}});
  }
});
