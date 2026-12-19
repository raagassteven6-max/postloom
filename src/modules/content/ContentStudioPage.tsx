import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { supabase } from "@/lib/supabase/client";
import { MediaLibrary } from "./MediaLibrary";
import { SourcePostImporter } from "./SourcePostImporter";
import { SourcePostInbox } from "./SourcePostInbox";

type Listing = {
  id: string; title: string; property_type: string; transaction_type: string;
  price_amount: number | null; currency_code: string; address_text: string | null;
  city: string | null; province: string | null; bedrooms: number | null;
  bathrooms: number | null; floor_area_sqm: number | null; lot_area_sqm: number | null;
  description: string | null;
};
type Draft = {
  id: string; listing_id: string; platform: "facebook" | "instagram";
  title: string; caption: string; status: "draft" | "in_review" | "approved" | "archived";
  approved_at: string | null; updated_at: string;
};
const STATUSES = [
  ["draft", "Draft"], ["in_review", "In review"], ["approved", "Approved"], ["archived", "Archived"],
] as const;

function price(value: number | null, currency: string) {
  return value === null ? "" : new Intl.NumberFormat("en-PH", { style: "currency", currency: currency || "PHP", maximumFractionDigits: 0 }).format(value);
}
function makeCaption(listing: Listing, platform: "facebook" | "instagram") {
  const location = [listing.address_text, listing.city, listing.province].filter(Boolean).join(", ");
  const facts = [
    listing.property_type !== "unknown" ? listing.property_type.replaceAll("_", " ") : "",
    listing.transaction_type !== "unknown" ? listing.transaction_type === "sale" ? "For sale" : listing.transaction_type === "rent" ? "For rent" : listing.transaction_type : "",
    price(listing.price_amount, listing.currency_code),
    listing.bedrooms !== null ? listing.bedrooms + " bedroom(s)" : "",
    listing.bathrooms !== null ? listing.bathrooms + " bathroom(s)" : "",
    listing.floor_area_sqm !== null && listing.floor_area_sqm > 0 ? listing.floor_area_sqm + " sqm floor area" : "",
    listing.lot_area_sqm !== null && listing.lot_area_sqm > 0 ? listing.lot_area_sqm + " sqm lot area" : "",
  ].filter(Boolean);
  const intro = platform === "facebook"
    ? "PROPERTY UPDATE"
    : "A property worth a closer look.";
  const detailBlock = facts.length ? facts.map((fact) => "• " + fact).join("\n") : "Message for verified property details.";
  return [intro, listing.title, location, detailBlock, listing.description?.trim(), "Interested? Send a message to ask about availability and viewing details.", "#PropertyListing #PhilippinesRealEstate"].filter(Boolean).join("\n\n");
}

export function ContentStudioPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [listingId, setListingId] = useState("");
  const [platform, setPlatform] = useState<"facebook" | "instagram">("facebook");
  const [draftId, setDraftId] = useState("");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [status, setStatus] = useState<Draft["status"]>("draft");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedMediaIds, setSelectedMediaIds] = useState<string[]>([]);
  const [sourceRefreshKey, setSourceRefreshKey] = useState(0);
  const [preferredSourceId, setPreferredSourceId] = useState("");

  const selectedListing = useMemo(() => listings.find((item) => item.id === listingId) ?? null, [listings, listingId]);
  const loadDrafts = async () => {
    const { data, error: queryError } = await supabase.from("content_drafts")
      .select("id,listing_id,platform,title,caption,status,approved_at,updated_at")
      .order("updated_at", { ascending: false });
    if (queryError) throw queryError;
    setDrafts((data ?? []) as Draft[]);
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data, error: queryError } = await supabase.from("listings")
          .select("id,title,property_type,transaction_type,price_amount,currency_code,address_text,city,province,bedrooms,bathrooms,floor_area_sqm,lot_area_sqm,description")
          .neq("workflow_status", "archived").order("updated_at", { ascending: false });
        if (queryError) throw queryError;
        if (!active) return;
        const rows = (data ?? []) as Listing[];
        setListings(rows);
        setListingId(rows[0]?.id ?? "");
        await loadDrafts();
      } catch {
        if (active) setError("Could not load listings or saved drafts. Check database access.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  function resetEditor() {
    setDraftId(""); setStatus("draft"); setTitle(""); setCaption(""); setSelectedMediaIds([]); setNotice(""); setError("");
  }
  async function selectDraft(draft: Draft) {
    setDraftId(draft.id); setListingId(draft.listing_id); setPlatform(draft.platform);
    setTitle(draft.title); setCaption(draft.caption); setStatus(draft.status);
    setNotice(""); setError("");
    const { data, error: mediaError } = await supabase.from("content_draft_media")
      .select("media_asset_id").eq("draft_id", draft.id).order("sort_order");
    if (mediaError) { setError("Draft loaded, but its selected media could not be loaded."); return; }
    setSelectedMediaIds((data ?? []).map((row) => row.media_asset_id as string));
  }
  function generate() {
    if (!selectedListing) return;
    setTitle(selectedListing.title + " — " + (platform === "facebook" ? "Facebook" : "Instagram"));
    setCaption(makeCaption(selectedListing, platform));
    setStatus("draft"); setDraftId(""); setSelectedMediaIds([]); setNotice("Caption prepared from saved listing facts. Review every detail before approval.");
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!listingId) return;
    setSaving(true); setError(""); setNotice("");
    const payload = {
      listing_id: listingId, platform, title: title.trim(), caption,
      status, approved_at: status === "approved" ? new Date().toISOString() : null,
    };
    try {
      let savedId = draftId;
      if (draftId) {
        const result = await supabase.from("content_drafts").update(payload).eq("id", draftId);
        if (result.error) throw result.error;
      } else {
        const result = await supabase.from("content_drafts").insert(payload).select("id").single();
        if (result.error) throw result.error;
        savedId = result.data.id;
      }
      const { error: clearError } = await supabase.from("content_draft_media").delete().eq("draft_id", savedId);
      if (clearError) throw clearError;
      if (selectedMediaIds.length) {
        const { error: attachError } = await supabase.from("content_draft_media").insert(
          selectedMediaIds.map((media_asset_id, sort_order) => ({ draft_id: savedId, listing_id: listingId, media_asset_id, sort_order }))
        );
        if (attachError) throw attachError;
      }
      await loadDrafts();
      setNotice(draftId ? "Draft and selected media updated." : "Draft and selected media saved.");
      setDraftId(savedId);
    } catch {
      setError("Could not save this draft. Check the title and database connection.");
    } finally { setSaving(false); }
  }

  return <section className="studio-page">
    <header className="page-header listing-page-header">
      <div><h2>Content Studio</h2><p>Prepare, edit and approve listing captions before any external publishing.</p></div>
      <Link className="listing-secondary-button" to="/imports">Manage listings</Link>
    </header>
    {error && <div className="form-error" role="alert">{error}</div>}
    {notice && <div className="listing-notice" role="status">{notice}</div>}
    <SourcePostImporter onImportStarted={() => { setPreferredSourceId(""); setSourceRefreshKey((value) => value + 1); }} onImported={(id) => { setPreferredSourceId(id); setSourceRefreshKey((value) => value + 1); }} />
    <SourcePostInbox listings={listings.map(({ id, title }) => ({ id, title }))} refreshKey={sourceRefreshKey} preferredSourceId={preferredSourceId} />
    {loading ? <div className="card">Loading Content Studio…</div> : listings.length === 0 ? (
      <div className="card studio-empty"><h3>No active listings yet</h3><p>Add a property in Listing Intake before preparing content.</p><Link className="btn" to="/imports">Add a listing</Link></div>
    ) : <div className="studio-layout">
      <section className="card studio-editor">
        <div className="studio-section-heading"><h3>{draftId ? "Edit saved draft" : "New content draft"}</h3><button type="button" className="listing-text-button" onClick={resetEditor}>New draft</button></div>
        <label className="listing-field"><span>Saved listing</span>
          <select value={listingId} disabled={Boolean(draftId)} onChange={(event) => { setListingId(event.target.value); setSelectedMediaIds([]); }}>
            {listings.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>
        <div className="studio-platforms"><span>Platform</span>
          <div>
            <button type="button" className={platform === "facebook" ? "studio-platform is-active" : "studio-platform"} onClick={() => { setPlatform("facebook"); setDraftId(""); }}>Facebook</button>
            <button type="button" className={platform === "instagram" ? "studio-platform is-active" : "studio-platform"} onClick={() => { setPlatform("instagram"); setDraftId(""); }}>Instagram</button>
          </div>
        </div>
        <div className="studio-generate-row"><p>Start with a caption built only from saved listing details.</p><button className="btn" type="button" onClick={generate}>Prepare caption</button></div>
        <form onSubmit={(event) => void save(event)}>
          <label className="listing-field"><span>Draft title</span><input required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
          <label className="listing-field studio-caption-field"><span>Caption</span><textarea required maxLength={10000} rows={14} value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Prepare a caption or write your own…" /></label>
          <div className="studio-editor-footer">
            <label className="listing-field"><span>Review status</span><select value={status} onChange={(event) => setStatus(event.target.value as Draft["status"])}>{STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <span className="studio-count">{caption.length}/10,000 characters</span>
            <button className="btn" type="submit" disabled={saving || !title.trim() || !caption.trim()}>{saving ? "Saving…" : "Save draft"}</button>
          </div>
          {status === "approved" && <p className="studio-approval-note">Approval is recorded locally in this draft. It does not publish or schedule a post.</p>}
        </form>
      </section>
      <div className="studio-media-column">
        <MediaLibrary key={listingId} listingId={listingId} selectedIds={selectedMediaIds} onSelectionChange={setSelectedMediaIds} />
        <p className="studio-media-help">Media selections are saved with this platform-specific draft. Uploaded files remain private in Postloom Storage.</p>
      </div>
      <aside className="card studio-drafts">
        <div className="studio-section-heading"><h3>Saved drafts</h3><span>{drafts.length}</span></div>
        {drafts.length === 0 ? <p className="listing-muted">Your saved drafts will appear here.</p> : <div className="studio-draft-list">
          {drafts.map((draft) => <button key={draft.id} type="button" className={draftId === draft.id ? "studio-draft is-selected" : "studio-draft"} onClick={() => selectDraft(draft)}>
            <strong>{draft.title}</strong><span>{draft.platform} · {draft.status.replace("_", " ")}</span><small>{new Date(draft.updated_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}</small>
          </button>)}
        </div>}
      </aside>
    </div>}
    <section className="studio-next-step"><strong>Publishing is not connected.</strong> Approved drafts remain in Postloom for review. Facebook publishing, scheduling and provider credentials are deliberately outside this phase.</section>
  </section>;
}
