import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { supabase } from "@/lib/supabase/client";

type Listing = {
  id: string;
  title: string;
  property_type: string;
  transaction_type: string;
  workflow_status: string;
  availability_status: string;
  price_amount: number | null;
  currency_code: string;
  address_text: string | null;
  city: string | null;
  province: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  floor_area_sqm: number | null;
  lot_area_sqm: number | null;
  description: string | null;
  updated_at: string;
};

type SourcePost = {
  id: string;
  platform: string;
  source_url: string;
  source_author_name: string | null;
  created_at: string;
};

type MediaAsset = {
  id: string;
  media_type: string;
  external_url: string;
  created_at: string;
};

type ListingDraft = {
  title: string;
  property_type: string;
  transaction_type: string;
  price_amount: string;
  address_text: string;
  city: string;
  province: string;
  bedrooms: string;
  bathrooms: string;
  floor_area_sqm: string;
  lot_area_sqm: string;
  description: string;
};

const EMPTY_DRAFT: ListingDraft = {
  title: "",
  property_type: "unknown",
  transaction_type: "sale",
  price_amount: "",
  address_text: "",
  city: "",
  province: "",
  bedrooms: "",
  bathrooms: "",
  floor_area_sqm: "",
  lot_area_sqm: "",
  description: "",
};

const PROPERTY_TYPES = [
  ["unknown", "Choose later"],
  ["house", "House"],
  ["condominium", "Condominium"],
  ["townhouse", "Townhouse"],
  ["lot", "Lot"],
  ["commercial", "Commercial"],
  ["industrial", "Industrial"],
  ["other", "Other"],
];

const TRANSACTION_TYPES = [
  ["sale", "For sale"],
  ["rent", "For rent"],
  ["lease", "For lease"],
  ["other", "Other"],
];

function numberOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatPrice(amount: number | null, currency: string): string {
  if (amount === null) return "Price not set";
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: currency || "PHP",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function toDraft(listing: Listing): ListingDraft {
  return {
    title: listing.title,
    property_type: listing.property_type,
    transaction_type: listing.transaction_type,
    price_amount: listing.price_amount?.toString() ?? "",
    address_text: listing.address_text ?? "",
    city: listing.city ?? "",
    province: listing.province ?? "",
    bedrooms: listing.bedrooms?.toString() ?? "",
    bathrooms: listing.bathrooms?.toString() ?? "",
    floor_area_sqm: listing.floor_area_sqm?.toString() ?? "",
    lot_area_sqm: listing.lot_area_sqm?.toString() ?? "",
    description: listing.description ?? "",
  };
}

export function ListingIntakePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [selected, setSelected] = useState<Listing | null>(null);
  const [sources, setSources] = useState<SourcePost[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [draft, setDraft] = useState<ListingDraft>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceAuthor, setSourceAuthor] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaType, setMediaType] = useState("image");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addingSource, setAddingSource] = useState(false);
  const [addingMedia, setAddingMedia] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadListings = useCallback(async (selectId?: string) => {
    const { data, error: queryError } = await supabase
      .from("listings")
      .select("id,title,property_type,transaction_type,workflow_status,availability_status,price_amount,currency_code,address_text,city,province,bedrooms,bathrooms,floor_area_sqm,lot_area_sqm,description,updated_at")
      .order("updated_at", { ascending: false });

    if (queryError) throw queryError;
    const rows = (data ?? []) as Listing[];
    setListings(rows);
    const next = rows.find((row) => row.id === selectId)
      ?? (selectId ? null : selected ? rows.find((row) => row.id === selected.id) ?? null : null)
      ?? rows[0]
      ?? null;
    setSelected(next);
    return next;
  }, [selected]);

  const loadRelated = useCallback(async (listingId: string) => {
    const [sourceResult, mediaResult] = await Promise.all([
      supabase.from("source_posts")
        .select("id,platform,source_url,source_author_name,created_at")
        .eq("listing_id", listingId)
        .order("created_at", { ascending: false }),
      supabase.from("media_assets")
        .select("id,media_type,external_url,created_at")
        .eq("listing_id", listingId)
        .order("created_at", { ascending: false }),
    ]);
    if (sourceResult.error) throw sourceResult.error;
    if (mediaResult.error) throw mediaResult.error;
    setSources((sourceResult.data ?? []) as SourcePost[]);
    setMedia((mediaResult.data ?? []) as MediaAsset[]);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data, error: queryError } = await supabase
          .from("listings")
          .select("id,title,property_type,transaction_type,workflow_status,availability_status,price_amount,currency_code,address_text,city,province,bedrooms,bathrooms,floor_area_sqm,lot_area_sqm,description,updated_at")
          .order("updated_at", { ascending: false });
        if (queryError) throw queryError;
        if (!active) return;
        const rows = (data ?? []) as Listing[];
        setListings(rows);
        setSelected(rows[0] ?? null);
      } catch {
        if (active) setError("Could not load listings. Check your connection and database access.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!selected) {
      setSources([]);
      setMedia([]);
      return () => { active = false; };
    }
    void (async () => {
      try {
        const [sourceResult, mediaResult] = await Promise.all([
          supabase.from("source_posts")
            .select("id,platform,source_url,source_author_name,created_at")
            .eq("listing_id", selected.id)
            .order("created_at", { ascending: false }),
          supabase.from("media_assets")
            .select("id,media_type,external_url,created_at")
            .eq("listing_id", selected.id)
            .order("created_at", { ascending: false }),
        ]);
        if (sourceResult.error) throw sourceResult.error;
        if (mediaResult.error) throw mediaResult.error;
        if (active) {
          setSources((sourceResult.data ?? []) as SourcePost[]);
          setMedia((mediaResult.data ?? []) as MediaAsset[]);
        }
      } catch {
        if (active) setError("The listing loaded, but its linked source or media records could not be loaded.");
      }
    })();
    return () => { active = false; };
  }, [selected?.id]);

  const filteredListings = listings.filter((listing) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return [listing.title, listing.city, listing.province, listing.address_text]
      .some((value) => value?.toLowerCase().includes(query));
  });

  async function handleWorkflowChange(value: string) {
    if (!selected || value === selected.workflow_status) return;
    setUpdatingStatus(true);
    setError(null);
    setNotice(null);
    const { error: updateError } = await supabase.from("listings")
      .update({ workflow_status: value }).eq("id", selected.id);
    if (updateError) {
      setError("Could not update the listing status.");
    } else {
      const updated = { ...selected, workflow_status: value, updated_at: new Date().toISOString() };
      setSelected(updated);
      setListings((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice("Listing status updated.");
    }
    setUpdatingStatus(false);
  }

  function updateDraft(field: keyof ListingDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function startNew() {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setError(null);
    setNotice(null);
    setShowForm(true);
  }

  function startEdit(listing: Listing) {
    setEditingId(listing.id);
    setDraft(toDraft(listing));
    setError(null);
    setNotice(null);
    setShowForm(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    const payload = {
      title: draft.title.trim(),
      property_type: draft.property_type,
      transaction_type: draft.transaction_type,
      price_amount: numberOrNull(draft.price_amount),
      address_text: draft.address_text.trim() || null,
      city: draft.city.trim() || null,
      province: draft.province.trim() || null,
      bedrooms: numberOrNull(draft.bedrooms),
      bathrooms: numberOrNull(draft.bathrooms),
      floor_area_sqm: numberOrNull(draft.floor_area_sqm),
      lot_area_sqm: numberOrNull(draft.lot_area_sqm),
      description: draft.description.trim() || null,
      currency_code: "PHP",
    };

    try {
      let savedId = editingId;
      if (editingId) {
        const { error: updateError } = await supabase
          .from("listings").update(payload).eq("id", editingId);
        if (updateError) throw updateError;
      } else {
        const { data, error: insertError } = await supabase
          .from("listings").insert(payload).select("id").single();
        if (insertError) throw insertError;
        savedId = data.id as string;
      }
      await loadListings(savedId ?? undefined);
      setShowForm(false);
      setEditingId(null);
      setNotice(editingId ? "Listing updated." : "Listing created.");
    } catch {
      setError("Could not save this listing. Check the required title, field values and database connection.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setAddingSource(true);
    setError(null);
    setNotice(null);
    try {
      const { error: insertError } = await supabase.from("source_posts").insert({
        listing_id: selected.id,
        platform: "facebook",
        source_url: sourceUrl.trim(),
        source_author_name: sourceAuthor.trim() || null,
      });
      if (insertError) throw insertError;
      setSourceUrl("");
      setSourceAuthor("");
      await loadRelated(selected.id);
      setNotice("Source post added.");
    } catch {
      setError("Could not add the source post. Use a valid HTTP or HTTPS URL.");
    } finally {
      setAddingSource(false);
    }
  }

  async function handleAddMedia(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setAddingMedia(true);
    setError(null);
    setNotice(null);
    try {
      const { error: insertError } = await supabase.from("media_assets").insert({
        listing_id: selected.id,
        media_type: mediaType,
        external_url: mediaUrl.trim(),
      });
      if (insertError) throw insertError;
      setMediaUrl("");
      await loadRelated(selected.id);
      setNotice("Media link added.");
    } catch {
      setError("Could not add this media link. Use a valid HTTP or HTTPS URL.");
    } finally {
      setAddingMedia(false);
    }
  }

  return (
    <section className="listing-page">
      <header className="page-header listing-page-header">
        <div>
          <h2>Listing Intake</h2>
          <p>Keep property details and the posts they came from in one place.</p>
        </div>
        <button className="btn" type="button" onClick={startNew}>+ New listing</button>
      </header>

      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="listing-notice" role="status">{notice}</div>}

      {showForm && (
        <form className="listing-form card" onSubmit={(event) => void handleSave(event)}>
          <div className="listing-form-heading">
            <h3>{editingId ? "Edit listing" : "New property listing"}</h3>
            <button className="listing-text-button" type="button" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
          <div className="listing-fields">
            <label className="listing-field listing-field-wide">
              <span>Property title *</span>
              <input required maxLength={180} value={draft.title} onChange={(event) => updateDraft("title", event.target.value)} placeholder="e.g. 3-bedroom house in Cebu City" />
            </label>
            <label className="listing-field">
              <span>Property type</span>
              <select value={draft.property_type} onChange={(event) => updateDraft("property_type", event.target.value)}>
                {PROPERTY_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="listing-field">
              <span>Transaction</span>
              <select value={draft.transaction_type} onChange={(event) => updateDraft("transaction_type", event.target.value)}>
                {TRANSACTION_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="listing-field">
              <span>Price (PHP)</span>
              <input type="number" min="0" step="0.01" value={draft.price_amount} onChange={(event) => updateDraft("price_amount", event.target.value)} placeholder="e.g. 4500000" />
            </label>
            <label className="listing-field">
              <span>City / municipality</span>
              <input value={draft.city} onChange={(event) => updateDraft("city", event.target.value)} />
            </label>
            <label className="listing-field">
              <span>Province</span>
              <input value={draft.province} onChange={(event) => updateDraft("province", event.target.value)} />
            </label>
            <label className="listing-field listing-field-wide">
              <span>Address / location details</span>
              <input value={draft.address_text} onChange={(event) => updateDraft("address_text", event.target.value)} />
            </label>
            <label className="listing-field">
              <span>Bedrooms</span>
              <input type="number" min="0" step="0.5" value={draft.bedrooms} onChange={(event) => updateDraft("bedrooms", event.target.value)} />
            </label>
            <label className="listing-field">
              <span>Bathrooms</span>
              <input type="number" min="0" step="0.5" value={draft.bathrooms} onChange={(event) => updateDraft("bathrooms", event.target.value)} />
            </label>
            <label className="listing-field">
              <span>Floor area (sqm)</span>
              <input type="number" min="0" step="0.01" value={draft.floor_area_sqm} onChange={(event) => updateDraft("floor_area_sqm", event.target.value)} />
            </label>
            <label className="listing-field">
              <span>Lot area (sqm)</span>
              <input type="number" min="0" step="0.01" value={draft.lot_area_sqm} onChange={(event) => updateDraft("lot_area_sqm", event.target.value)} />
            </label>
            <label className="listing-field listing-field-wide">
              <span>Description / notes</span>
              <textarea rows={4} value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} />
            </label>
          </div>
          <div className="listing-form-actions">
            <button className="btn" type="submit" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Create listing"}</button>
          </div>
        </form>
      )}

      <div className="listing-workspace">
        <section className="card listing-list-panel">
          <div className="listing-panel-heading">
            <h3>Properties</h3>
            <span>{filteredListings.length}{search ? ` / ${listings.length}` : ""}</span>
          </div>
          <div className="listing-search-wrap">
            <input aria-label="Search properties" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title or location…" />
          </div>
          {loading ? <p className="listing-muted">Loading listings…</p> : listings.length === 0 ? (
            <div className="listing-empty">
              <strong>No listings yet</strong>
              <p>Add your first property to start organizing your content.</p>
              <button className="btn" type="button" onClick={startNew}>Create first listing</button>
            </div>
          ) : (
            <div className="listing-items">
              {filteredListings.map((listing) => (
                <button
                  type="button"
                  key={listing.id}
                  className={`listing-item${selected?.id === listing.id ? " is-selected" : ""}`}
                  onClick={() => { setSelected(listing); setShowForm(false); }}
                >
                  <span className="listing-item-title">{listing.title}</span>
                  <span className="listing-item-meta">{[listing.city, listing.province].filter(Boolean).join(", ") || "Location not set"}</span>
                  <span className="listing-item-bottom">
                    <span>{formatPrice(listing.price_amount, listing.currency_code)}</span>
                    <span className={`listing-status status-${listing.workflow_status}`}>{listing.workflow_status}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          {!loading && listings.length > 0 && filteredListings.length === 0 && <p className="listing-muted listing-no-results">No matching listings.</p>}
        </section>

        <section className="listing-detail-column">
          {selected ? (
            <>
              <article className="card listing-detail-card">
                <div className="listing-detail-heading">
                  <div>
                    <span className="listing-eyebrow">{selected.property_type} · {selected.transaction_type}</span>
                    <h3>{selected.title}</h3>
                    <p>{[selected.address_text, selected.city, selected.province].filter(Boolean).join(", ") || "No location details added"}</p>
                  </div>
                  <div className="listing-detail-actions">
                    <label className="listing-status-control">
                      <span>Status</span>
                      <select value={selected.workflow_status} disabled={updatingStatus} onChange={(event) => void handleWorkflowChange(event.target.value)}>
                        <option value="new">New</option>
                        <option value="reviewing">Reviewing</option>
                        <option value="ready">Ready</option>
                        <option value="archived">Archived</option>
                      </select>
                    </label>
                    <button className="listing-secondary-button" type="button" onClick={() => startEdit(selected)}>Edit</button>
                    <Link className="listing-secondary-button" to={`/listings/${selected.id}`}>Details</Link>
                  </div>
                </div>
                <div className="listing-facts">
                  <div><span>Price</span><strong>{formatPrice(selected.price_amount, selected.currency_code)}</strong></div>
                  <div><span>Bedrooms</span><strong>{selected.bedrooms ?? "—"}</strong></div>
                  <div><span>Bathrooms</span><strong>{selected.bathrooms ?? "—"}</strong></div>
                  <div><span>Floor area</span><strong>{selected.floor_area_sqm ? `${selected.floor_area_sqm} sqm` : "—"}</strong></div>
                  <div><span>Lot area</span><strong>{selected.lot_area_sqm ? `${selected.lot_area_sqm} sqm` : "—"}</strong></div>
                </div>
                {selected.description && <p className="listing-description">{selected.description}</p>}
                <div className="listing-updated">Last updated {formatDate(selected.updated_at)}</div>
              </article>

              <article className="card listing-related-card">
                <div className="listing-panel-heading"><h3>Source posts</h3><span>{sources.length}</span></div>
                <form className="listing-inline-form" onSubmit={(event) => void handleAddSource(event)}>
                  <input aria-label="Source post URL" type="url" required value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="Paste Facebook or other post URL" />
                  <input aria-label="Source author (optional)" value={sourceAuthor} onChange={(event) => setSourceAuthor(event.target.value)} placeholder="Author (optional)" />
                  <button className="btn" type="submit" disabled={addingSource}>{addingSource ? "Adding…" : "Add source"}</button>
                </form>
                {sources.length ? <ul className="listing-link-list">{sources.map((source) => (
                  <li key={source.id}>
                    <a href={source.source_url} target="_blank" rel="noreferrer">{source.source_url}</a>
                    <span>{source.source_author_name || source.platform} · {formatDate(source.created_at)}</span>
                  </li>
                ))}</ul> : <p className="listing-muted">No source posts attached yet.</p>}
              </article>

              <article className="card listing-related-card">
                <div className="listing-panel-heading"><h3>Media links</h3><span>{media.length}</span></div>
                <form className="listing-inline-form listing-media-form" onSubmit={(event) => void handleAddMedia(event)}>
                  <input aria-label="Media URL" type="url" required value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} placeholder="Paste image or video URL" />
                  <select aria-label="Media type" value={mediaType} onChange={(event) => setMediaType(event.target.value)}>
                    <option value="image">Image</option>
                    <option value="video">Video</option>
                    <option value="document">Document</option>
                    <option value="other">Other</option>
                  </select>
                  <button className="btn" type="submit" disabled={addingMedia}>{addingMedia ? "Adding…" : "Add media"}</button>
                </form>
                {media.length ? <ul className="listing-link-list">{media.map((asset) => (
                  <li key={asset.id}>
                    <a href={asset.external_url} target="_blank" rel="noreferrer">{asset.external_url}</a>
                    <span>{asset.media_type} · {formatDate(asset.created_at)}</span>
                  </li>
                ))}</ul> : <p className="listing-muted">No media links attached yet.</p>}
              </article>
            </>
          ) : !loading && listings.length === 0 ? (
            <div className="card listing-detail-empty"><h3>Your listing workspace is ready</h3><p>Create a property listing to add its details, source posts and media links.</p></div>
          ) : null}
        </section>
      </div>
    </section>
  );
}
