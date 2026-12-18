import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import { extractPropertyFacts, resolveFacebookSourceUrl } from "./sourcePostUrl";

export function SourcePostImporter({ onSaved }: { onSaved?: () => void }) {
  const [sourceUrl,setSourceUrl]=useState("");
  const [caption,setCaption]=useState("");
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [saved,setSaved]=useState<{id:string;status:string}|null>(null);
  const facts=extractPropertyFacts(caption);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaved(null);
    try { resolveFacebookSourceUrl(sourceUrl); }
    catch(e) { setError(e instanceof Error?e.message:"Invalid Facebook URL."); return; }
    setSaving(true);
    try {
      const {data,error:invokeError}=await supabase.functions.invoke("source-import",{body:{sourceUrl,originalCaption:caption}});
      if(invokeError) throw invokeError;
      setSaved({id:data.sourcePost.id,status:data.sourcePost.import_status});
      onSaved?.();
      setSourceUrl("");
      setCaption("");
    } catch(e) { setError(e instanceof Error?e.message:"Could not save source post."); }
    finally { setSaving(false); }
  }
  return <section className="card source-importer">
    <div className="studio-section-heading"><div><h3>Import a source post</h3><p>Save a Facebook reference and caption. Direct Facebook retrieval is not enabled until Meta authorization is approved.</p></div></div>
    <form onSubmit={(e)=>void submit(e)}>
      <label className="listing-field"><span>Facebook post URL</span><input type="url" required maxLength={2048} value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder="https://www.facebook.com/…" /></label>
      <label className="listing-field"><span>Original caption (optional)</span><textarea rows={4} maxLength={20000} value={caption} onChange={e=>setCaption(e.target.value)} placeholder="Paste the source caption if available. Postloom keeps it unchanged." /></label>
      {Object.keys(facts).length>0 && <div className="listing-notice"><strong>Detected details to review:</strong> {Object.entries(facts).map(([k,v])=>k+": "+v).join(" · ")}</div>}
      {error && <div className="form-error" role="alert">{error}</div>}
      {saved && <div className="listing-notice" role="status">Source saved ({saved.status}). Reference ID: {saved.id}. Add permitted media using the Media Library; verify all extracted facts before linking this source to a listing.</div>}
      <button className="btn" type="submit" disabled={saving}>{saving?"Saving source…":"Save source reference"}</button>
    </form>
  </section>;
}
