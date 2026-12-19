import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { MediaLibrary } from "./MediaLibrary";
import { chooseSourcePreviewId, isCurrentSourcePreviewRequest } from "./sourcePreviewState";

type ListingOption = { id: string; title: string };
type SourceAttachment = { id: string; media_type: "image" | "video"; storage_path: string; mime_type: string | null; file_size_bytes: number | null; previewUrl?: string };
type SourcePost = {
  id: string; listing_id: string | null; source_url: string; original_caption: string | null;
  source_author_name: string | null; source_published_at: string | null; source_snapshot: Record<string, unknown> | null;
  import_status: "not_started" | "awaiting_authorization" | "awaiting_review" | "partial" | "completed" | "failed";
  permission_status: "unknown" | "permitted" | "restricted" | "not_permitted";
  import_error: string | null; created_at: string; last_seen_at: string;
};
const STATUS_LABEL: Record<SourcePost["import_status"], string> = {
  not_started: "Not started", awaiting_authorization: "Needs creator-provided access",
  awaiting_review: "Ready for review", partial: "Partially processed",
  completed: "Completed", failed: "Needs attention",
};
const STATUS_CLASS: Record<SourcePost["import_status"], string> = {
  not_started: "source-status-muted", awaiting_authorization: "source-status-waiting",
  awaiting_review: "source-status-review", partial: "source-status-waiting",
  completed: "source-status-done", failed: "source-status-error",
};

export function SourcePostInbox({ listings, refreshKey = 0, preferredSourceId = "" }: { listings: ListingOption[]; refreshKey?: number; preferredSourceId?: string }) {
  const [sources, setSources] = useState<SourcePost[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [caption, setCaption] = useState("");
  const [listingId, setListingId] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attachments, setAttachments] = useState<SourceAttachment[]>([]);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [cleaningImports, setCleaningImports] = useState(false);
  const selected = sources.find((source) => source.id === selectedId) ?? null;

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data, error: queryError } = await supabase.from("source_posts")
        .select("id,listing_id,source_url,original_caption,source_author_name,source_published_at,source_snapshot,import_status,permission_status,import_error,created_at,last_seen_at")
        .order("last_seen_at", { ascending: false }).limit(100);
      if (queryError) throw queryError;
      const rows = (data ?? []) as SourcePost[];
      setSources(rows);
      setSelectedId((current) => chooseSourcePreviewId(rows, preferredSourceId, current));
    } catch {
      setError("Could not load the source inbox. Check your signed-in account and source_posts access policy.");
    } finally { setLoading(false); }
  }, [preferredSourceId]);

  useEffect(() => { void load(); }, [load, refreshKey]);
  useEffect(() => {
    if (preferredSourceId !== "__clear__") return;
    setSelectedId(""); setAttachments([]); setCaption(""); setListingId(""); setNotice(""); setError("");
  }, [preferredSourceId]);
  useEffect(() => {
    let active = true;
    async function loadAttachments() {
      setAttachments([]);
      setAttachmentsLoading(Boolean(selectedId));
      if (!selectedId) return;
      const { data, error: queryError } = await supabase.from("source_import_attachments")
        .select("id,media_type,storage_path,mime_type,file_size_bytes")
        .eq("source_post_id", selectedId).eq("status", "saved").not("storage_path", "is", null).order("created_at", { ascending: true });
      if (queryError) { if (active) setAttachments([]); }
      else {
        const rows = await Promise.all((data ?? []).map(async (item) => {
          const { data: signed, error: signedError } = await supabase.storage.from("postloom-media").createSignedUrl(item.storage_path, 3600);
          return { ...item, previewUrl: signedError ? undefined : signed?.signedUrl } as SourceAttachment;
        }));
        if (isCurrentSourcePreviewRequest(selectedId, selectedId, active)) setAttachments(rows);
      }
      if (active) setAttachmentsLoading(false);
    }
    void loadAttachments();
    return () => { active = false; };
  }, [selectedId, refreshKey]);

  useEffect(() => {
    setAttachments([]);
    setCaption(selected?.original_caption ?? "");
    setListingId(selected?.listing_id ?? "");
    setNotice("");
  }, [selectedId, selected?.original_caption, selected?.listing_id]);

  async function saveReview() {
    if (!selected) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const { error: updateError } = await supabase.from("source_posts").update({
        original_caption: caption, listing_id: listingId || null,
        import_status: selected.import_status,
      }).eq("id", selected.id);
      if (updateError) throw updateError;

      if (listingId) {
        const [{ data: sourceData, error: sourceError }, { data: listing, error: listingError }] = await Promise.all([
          supabase.from("source_posts").select("extracted_fields").eq("id", selected.id).single(),
          supabase.from("listings").select("price_amount,currency_code,bedrooms,bathrooms,floor_area_sqm,lot_area_sqm,address_text").eq("id", listingId).single(),
        ]);
        if (sourceError) throw sourceError;
        if (listingError) throw listingError;
        const facts = (sourceData?.extracted_fields ?? {}) as Record<string, unknown>;
        const patch: Record<string, unknown> = {};
        const number = (value: unknown) => {
          if (typeof value !== "string" && typeof value !== "number") return null;
          const parsed = Number(String(value).replace(/,/g, ""));
          return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
        };
        const price = number(facts.price);
        if (listing.price_amount == null && price != null) patch.price_amount = price;
        if (listing.bedrooms == null && number(facts.bedrooms) != null) patch.bedrooms = number(facts.bedrooms);
        if (listing.bathrooms == null && number(facts.bathrooms) != null) patch.bathrooms = number(facts.bathrooms);
        if (listing.floor_area_sqm == null && number(facts.floorAreaSqm) != null) patch.floor_area_sqm = number(facts.floorAreaSqm);
        if (listing.lot_area_sqm == null && number(facts.lotAreaSqm) != null) patch.lot_area_sqm = number(facts.lotAreaSqm);
        if (!listing.address_text && typeof facts.location === "string" && facts.location.trim()) patch.address_text = facts.location.trim();
        if (listing.price_amount == null && price != null && facts.currency === "USD") patch.currency_code = "USD";
        if (Object.keys(patch).length) {
          const { error: listingUpdateError } = await supabase.from("listings").update(patch).eq("id", listingId);
          if (listingUpdateError) throw listingUpdateError;
        }

        const { data: attachments, error: attachmentError } = await supabase.from("source_import_attachments")
          .select("id,media_type,storage_path,mime_type,file_size_bytes,checksum_sha256,metadata")
          .eq("source_post_id", selected.id).eq("status", "saved").is("media_asset_id", null).not("storage_path", "is", null);
        if (attachmentError) throw attachmentError;
        for (const attachment of attachments ?? []) {
          const { data: existingAsset, error: existingAssetError } = await supabase.from("media_assets")
            .select("id").eq("storage_path", attachment.storage_path).maybeSingle();
          if (existingAssetError) throw existingAssetError;
          let assetId = existingAsset?.id as string | undefined;
          if (!assetId) {
            const { data: asset, error: assetError } = await supabase.from("media_assets").insert({
              listing_id: listingId,
              media_type: attachment.media_type, storage_path: attachment.storage_path,
              mime_type: attachment.mime_type, file_size_bytes: attachment.file_size_bytes,
              checksum_sha256: attachment.checksum_sha256, metadata: attachment.metadata ?? {},
            }).select("id").single();
            if (assetError) throw assetError;
            assetId = asset.id;
          }
          const { error: linkError } = await supabase.from("source_import_attachments")
            .update({ media_asset_id: assetId }).eq("id", attachment.id);
          if (linkError) throw linkError;
        }
      }
      setNotice("Source review saved. Empty listing facts were filled from extracted details; existing values were preserved. Imported media is now available in the listing Media Library.");
      await load();
    } catch {
      setError("Could not save this source. Confirm the listing is active and belongs to your account.");
    } finally { setSaving(false); }
  }

  async function cleanImportedFiles() {
    if (cleaningImports || !window.confirm("Remove all files downloaded by Facebook source imports? Original listing uploads and source captions will be kept.")) return;
    setCleaningImports(true); setError(""); setNotice("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("cleanup-source-imports", { body: {} });
      if (invokeError) throw invokeError;
      setAttachments([]);
      setNotice("Cleaned " + (data?.files_removed ?? 0) + " imported media files across " + (data?.sources_preserved ?? 0) + " sources. Original listing uploads and captions were kept.");
      await load();
    } catch {
      setError("Could not clean imported media. Please refresh and try again.");
    } finally { setCleaningImports(false); }
  }

  async function retryCapture() {
    if (!selected) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("source-import", {
        body: { sourceUrl: selected.source_url, originalCaption: selected.original_caption ?? "" },
      });
      if (invokeError) throw invokeError;
      const result = data;
      if (!result?.sourcePost?.id) throw new Error("The hosted importer did not return a source record.");
      setNotice("Import " + result.status + ": " + (result.media?.length ?? 0) + " media saved; " + (result.failedMedia?.length ?? 0) + " failed.");
      await load();
    } catch {
      setError("Could not refresh the source reference. Check your connection and sign-in, then try again.");
    } finally { setSaving(false); }
  }

  const visible = sources.filter((source) => filter === "all" || source.import_status === filter);
  return <section className="card source-inbox" aria-labelledby="source-inbox-title">
    <div className="studio-section-heading source-inbox-heading">
      <div><h3 id="source-inbox-title">Source post inbox</h3><p>Review retrieved captions and media, then associate a source with a listing.</p></div>
      <button type="button" className="listing-secondary-button" onClick={() => void load()} disabled={loading}>Refresh</button>
    </div>
    <div className="source-inbox-toolbar">
      <label className="listing-field"><span>Filter sources</span>
        <select value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="all">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <span className="listing-muted">{sources.length} saved source{sources.length === 1 ? "" : "s"} · latest 100</span>
    </div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {notice && <div className="listing-notice" role="status">{notice}</div>}
    {loading ? <p className="listing-muted">Loading saved sources…</p> : sources.length === 0 ? (
      <div className="source-inbox-empty"><strong>No source posts yet</strong><p>Paste a public Facebook post URL above. Postloom retrieves content and downloadable media through its hosted importer.</p></div>
    ) : <div className="source-inbox-layout">
      <nav className="source-inbox-list" aria-label="Saved source posts">
        {visible.length === 0 ? <p className="listing-muted">No sources match this status.</p> : visible.map((source) => (
          <button type="button" key={source.id} className={selectedId === source.id ? "source-inbox-item is-selected" : "source-inbox-item"} onClick={() => setSelectedId(source.id)} aria-pressed={selectedId === source.id}>
            <span className="source-inbox-url">{source.source_url}</span>
            <span className="source-inbox-item-meta"><span className={"source-status " + STATUS_CLASS[source.import_status]}>{STATUS_LABEL[source.import_status]}</span><time dateTime={source.last_seen_at}>{new Date(source.last_seen_at).toLocaleDateString()}</time></span>
          </button>
        ))}
      </nav>
      {selected && <article className="source-inbox-detail">
        <div className="source-inbox-detail-top"><span className={"source-status " + STATUS_CLASS[selected.import_status]}>{STATUS_LABEL[selected.import_status]}</span><span className="listing-muted">Permission: {selected.permission_status.replaceAll("_", " ")}</span></div>
        {selected.source_author_name && <p className="listing-muted">Author: {selected.source_author_name}{selected.source_published_at ? " · " + new Date(selected.source_published_at).toLocaleString() : ""}</p>}
        {selected.source_snapshot?.media_discovered != null && <p className="listing-muted">Media: {String(selected.source_snapshot.media_saved ?? 0)} saved / {String(selected.source_snapshot.media_discovered)} discovered / {String(selected.source_snapshot.media_failed ?? 0)} failed / {String(selected.source_snapshot.media_skipped ?? 0)} skipped.</p>}
        <section className="source-attachment-preview" aria-label="Imported source media">
          <div className="studio-section-heading"><div><h4>Imported media</h4><p>{attachments.length} saved file{attachments.length === 1 ? "" : "s"}</p></div><button type="button" className="listing-secondary-button" onClick={() => void cleanImportedFiles()} disabled={cleaningImports}>{cleaningImports ? "Cleaning…" : "Clear imported files"}</button></div>
          {attachmentsLoading ? <p className="listing-muted">Loading saved media…</p> : attachments.length === 0 ? <p className="listing-muted">No saved media files are attached to this source.</p> : <div className="studio-media-grid">
            {attachments.map((item) => <article className="studio-media-item" key={item.id}>
              {item.previewUrl && item.media_type === "image" ? <img src={item.previewUrl} alt="Imported Facebook post media" loading="lazy" /> :
                item.previewUrl && item.media_type === "video" ? <video src={item.previewUrl} controls playsInline preload="metadata" /> :
                <div className="studio-media-file">{item.media_type === "video" ? "VIDEO" : "IMAGE"} · Preview unavailable</div>}
              <div className="studio-media-meta"><strong>{item.media_type === "video" ? "Imported video" : "Imported image"}</strong><small>{item.file_size_bytes ? (item.file_size_bytes / 1024 / 1024).toFixed(2) + " MB" : "Saved privately"}</small></div>
            </article>)}
          </div>}
        </section>
        <a href={selected.source_url} target="_blank" rel="noopener noreferrer" className="source-inbox-open">Open original Facebook post ↗</a>
        <label className="listing-field"><span>Original caption supplied by creator</span>
          <textarea rows={7} maxLength={20000} value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Paste the caption provided by the creator. It will be stored verbatim." />
        </label>
        <label className="listing-field"><span>Associate with a saved listing (optional)</span>
          <select value={listingId} onChange={(event) => setListingId(event.target.value)}>
            <option value="">Not linked to a listing</option>
            {listings.map((listing) => <option key={listing.id} value={listing.id}>{listing.title}</option>)}
          </select>
        </label>
        {selected.import_error && <p className="form-error" role="alert">{selected.import_error}</p>}
        <div className="source-inbox-actions">
          <button type="button" className="btn" onClick={() => void saveReview()} disabled={saving}>{saving ? "Saving…" : "Save review details"}</button>
          <button type="button" className="listing-secondary-button" onClick={() => void retryCapture()} disabled={saving}>Refresh URL reference</button>
        </div>
        <p className="source-inbox-boundary">Postloom imports only caption and media Facebook exposes publicly. When linked to a listing, saved attachments are added to its private Media Library. Select those assets in Content Studio to use them in your own listing marketing draft.</p>
        {listingId && <MediaLibrary key={listingId} listingId={listingId} selectedIds={[]} onSelectionChange={() => undefined} selectionMode={false} />}
      </article>}
    </div>}
  </section>;
}
