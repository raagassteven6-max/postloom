import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import { extractPropertyFacts, resolveFacebookSourceUrl } from "./sourcePostUrl";

type ImportResult = { status: string; caption?: string; author?: string; discovered?: number; media?: Array<{type:string;size:number}>; failedMedia?: Array<{error:string}>; skippedMedia?: Array<{error:string}> };

export function SourcePostImporter({ onImportStarted, onImported }: { onImportStarted?: () => void; onImported?: (sourcePostId: string) => void }) {
  const [sourceUrl, setSourceUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{id:string;status:string}|null>(null);
  const [result, setResult] = useState<ImportResult|null>(null);
  const facts = extractPropertyFacts(caption);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaved(null); setResult(null); onImportStarted?.();
    try { resolveFacebookSourceUrl(sourceUrl); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Invalid Facebook URL."); return; }
    setSaving(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("source-import", { body: { sourceUrl, originalCaption: caption } });
      if (invokeError) throw invokeError;
      const sourcePostId = data?.sourcePost?.id as string | undefined;
      if (!sourcePostId) throw new Error("The source reference was not returned by Postloom.");
      setResult(data as ImportResult);
      setSaved({ id: sourcePostId, status: data.status || data.sourcePost.import_status || "partial" });
      onImported?.(sourcePostId);
      setSourceUrl(""); setCaption("");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not import this Facebook post.";
      setError(message);
    } finally { setSaving(false); }
  }

  return <section className="card source-importer">
    <div className="studio-section-heading"><div><h3>Import a source post</h3><p>Paste a public Facebook post URL. Postloom retrieves publicly exposed post details and downloadable media through its hosted importer.</p></div></div>
    <form onSubmit={(event) => void submit(event)}>
      <label className="listing-field"><span>Facebook post URL</span><input type="url" required maxLength={2048} value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://www.facebook.com/…" /></label>
      <label className="listing-field"><span>Original caption (optional)</span><textarea rows={3} maxLength={20000} value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Optional caption supplied by the creator." /></label>
      {Object.keys(facts).length > 0 && <div className="listing-notice"><strong>Detected details to review:</strong> {Object.entries(facts).map(([key,value]) => key + ": " + value).join(" · ")}</div>}
      {error && <div className="form-error" role="alert">{error}</div>}
      {saved && <div className="listing-notice" role="status">Source {saved.id} · {saved.status}{result ? ` · ${result.media?.length ?? 0} media saved · ${result.failedMedia?.length ?? 0} failed · ${result.skippedMedia?.length ?? 0} skipped` : " · source reference saved; local retrieval did not finish"}</div>}
      {result?.caption && <div className="listing-notice"><strong>Retrieved caption:</strong><p>{result.caption.slice(0, 1200)}</p>{result.caption.length > 1200 && <small>Caption is stored in full in the source inbox.</small>}</div>}
      <button className="btn" type="submit" disabled={saving}>{saving ? "Retrieving post and media…" : "Import Facebook post"}</button>
    </form>
    <p className="source-inbox-boundary">Hosted import supports content and media Facebook exposes publicly. Posts requiring a Facebook login or private-group access cannot be fetched by this public importer. Imported media is stored privately in Postloom.</p>
  </section>;
}
