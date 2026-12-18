import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import { loadEnv } from "@/config/env";
import { extractPropertyFacts, resolveFacebookSourceUrl } from "./sourcePostUrl";

type ImportResult = { status: string; caption?: string; author?: string; discovered?: number; media?: Array<{type:string;size:number}>; failedMedia?: Array<{error:string}>; skippedMedia?: Array<{error:string}> };

export function SourcePostImporter({ onSaved }: { onSaved?: () => void }) {
  const [sourceUrl, setSourceUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{id:string;status:string}|null>(null);
  const [result, setResult] = useState<ImportResult|null>(null);
  const facts = extractPropertyFacts(caption);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaved(null); setResult(null);
    try { resolveFacebookSourceUrl(sourceUrl); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Invalid Facebook URL."); return; }
    setSaving(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("source-import", { body: { sourceUrl, originalCaption: caption } });
      if (invokeError) throw invokeError;
      const sourcePostId = data?.sourcePost?.id as string | undefined;
      if (!sourcePostId) throw new Error("The source reference was not returned by Postloom.");
      setSaved({ id: sourcePostId, status: data.sourcePost.import_status });
      onSaved?.();
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session?.access_token || !sessionData.session.user) {
        throw new Error("Source saved, but your Postloom session is unavailable. Sign in again before running the local importer.");
      }
      const env = loadEnv();
      const response = await fetch("http://127.0.0.1:8765/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceUrl, sourcePostId, ownerId: sessionData.session.user.id,
          supabaseUrl: env.supabaseUrl, anonKey: env.supabaseAnonKey,
          accessToken: sessionData.session.access_token,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Local Facebook worker could not complete the import.");
      setResult(payload as ImportResult);
      setSaved({ id: sourcePostId, status: payload.status || "partial" });
      setSourceUrl(""); setCaption(""); onSaved?.();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not import this Facebook post.";
      setError(message);
      onSaved?.();
    } finally { setSaving(false); }
  }

  return <section className="card source-importer">
    <div className="studio-section-heading"><div><h3>Import a source post</h3><p>Paste the post URL. Postloom opens your local Facebook browser session and imports only content visible to your signed-in account.</p></div></div>
    <form onSubmit={(event) => void submit(event)}>
      <label className="listing-field"><span>Facebook post URL</span><input type="url" required maxLength={2048} value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://www.facebook.com/…" /></label>
      <label className="listing-field"><span>Original caption (optional)</span><textarea rows={3} maxLength={20000} value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Optional caption supplied by the creator. The browser import will retrieve rendered text when available." /></label>
      {Object.keys(facts).length > 0 && <div className="listing-notice"><strong>Detected details to review:</strong> {Object.entries(facts).map(([key,value]) => key + ": " + value).join(" · ")}</div>}
      {error && <div className="form-error" role="alert">{error}</div>}
      {saved && <div className="listing-notice" role="status">Source {saved.id} · {saved.status}{result ? ` · ${result.media?.length ?? 0} media saved · ${result.failedMedia?.length ?? 0} failed · ${result.skippedMedia?.length ?? 0} skipped` : " · source reference saved; local retrieval did not finish"}</div>}
      {result?.caption && <div className="listing-notice"><strong>Retrieved caption:</strong><p>{result.caption.slice(0, 1200)}</p>{result.caption.length > 1200 && <small>Caption is stored in full in the source inbox.</small>}</div>}
      <button className="btn" type="submit" disabled={saving}>{saving ? "Retrieving post and media…" : "Import Facebook post"}</button>
    </form>
    <p className="source-inbox-boundary">Start the local worker first: <code>python worker/facebook_worker.py</code>. On first use, sign in manually in the visible browser. Postloom does not bypass checkpoints or private-post restrictions. Source URLs stay internal; imported media is stored privately.</p>
  </section>;
}
