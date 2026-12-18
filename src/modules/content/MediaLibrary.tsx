import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { loadEnv } from "@/config/env";

type Asset = {
  id: string; listing_id: string; media_type: "image" | "video";
  storage_path: string | null; external_url: string | null;
  mime_type: string | null; file_size_bytes: number | null; created_at: string;
  metadata?: Record<string, unknown> | null;
  previewUrl?: string;
};
type Props = {
  listingId: string;
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  selectionMode?: boolean;
};

const BUCKET = "postloom-media";
const MAX_FILE_BYTES = 100 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg","image/png","image/webp","image/gif","image/heic","video/mp4","video/quicktime","video/webm"]);

function readableSize(bytes: number | null) {
  if (bytes === null) return "External media";
  return bytes >= 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
}

export function MediaLibrary({ listingId, selectedIds, onSelectionChange, selectionMode = true }: Props) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string[]>([]);
  const [progress, setProgress] = useState("");
  const [progressPercent, setProgressPercent] = useState<number | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function load() {
    setLoading(true); setError("");
    try {
      const { data, error: queryError } = await supabase.from("media_assets")
        .select("id,listing_id,media_type,storage_path,external_url,mime_type,file_size_bytes,metadata,created_at")
        .eq("listing_id", listingId).order("created_at", { ascending: false });
      if (queryError) throw queryError;
      const rows = (data ?? []) as Asset[];
      const withPreviews = await Promise.all(rows.map(async (asset) => {
        if (!asset.storage_path) return asset;
        const { data: signed, error: signedError } = await supabase.storage.from(BUCKET).createSignedUrl(asset.storage_path, 3600);
        return { ...asset, previewUrl: signedError ? undefined : signed?.signedUrl };
      }));
      setAssets(withPreviews);
    } catch {
      setError("Could not load this listing's media library. Check Storage setup and access policies.");
    } finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, [listingId]);

  async function uploadFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    setError("");
    const files = Array.from(fileList);
    for (const file of files) {
      if (!ALLOWED.has(file.type)) { setError(file.name + ": unsupported file type."); continue; }
      if (file.size > MAX_FILE_BYTES) { setError(file.name + ": exceeds the 100 MB limit."); continue; }
      setUploading((current) => [...current, file.name]);
      setProgress("Uploading " + file.name + "…");
      setProgressPercent(0);
      let objectPath: string | null = null;
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !sessionData.session?.user) throw new Error("Your session has expired. Sign in again.");
        const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
        objectPath = sessionData.session.user.id + "/" + listingId + "/" + crypto.randomUUID() + "." + extension;
        const env = loadEnv();
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          const encodedPath = objectPath!.split("/").map(encodeURIComponent).join("/");
          xhr.open("POST", env.supabaseUrl.replace(/\/$/, "") + "/storage/v1/object/" + BUCKET + "/" + encodedPath);
          xhr.setRequestHeader("apikey", env.supabaseAnonKey);
          xhr.setRequestHeader("Authorization", "Bearer " + sessionData.session!.access_token);
          xhr.setRequestHeader("Content-Type", file.type);
          xhr.setRequestHeader("Cache-Control", "max-age=3600");
          xhr.setRequestHeader("x-upsert", "false");
          xhr.upload.addEventListener("progress", (event) => {
            if (event.lengthComputable) setProgressPercent(Math.round((event.loaded / event.total) * 100));
          });
          xhr.addEventListener("load", () => {
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else {
              let message = "Storage upload failed (" + xhr.status + ").";
              try { message = JSON.parse(xhr.responseText)?.message ?? message; } catch { /* retain status message */ }
              reject(new Error(message));
            }
          });
          xhr.addEventListener("error", () => reject(new Error("Network error while uploading the file.")));
          xhr.addEventListener("abort", () => reject(new Error("Upload was cancelled.")));
          xhr.send(file);
        });
        const { error: insertError } = await supabase.from("media_assets").insert({
          listing_id: listingId, origin_type: "original",
          media_type: file.type.startsWith("video/") ? "video" : "image",
          storage_path: objectPath, mime_type: file.type, file_size_bytes: file.size,
          metadata: { original_filename: file.name },
        });
        if (insertError) {
          await supabase.storage.from(BUCKET).remove([objectPath]);
          throw insertError;
        }
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "Upload failed.";
        setError(file.name + ": " + message);
      } finally {
        setUploading((current) => current.filter((name) => name !== file.name));
      }
    }
    setProgress("");
    setProgressPercent(null);
    if (inputRef.current) inputRef.current.value = "";
    await load();
  }

  async function removeAsset(asset: Asset) {
    if (!window.confirm("Delete this media file from the listing and its drafts?")) return;
    setError("");
    try {
      if (asset.storage_path) {
        const { error: storageError } = await supabase.storage.from(BUCKET).remove([asset.storage_path]);
        if (storageError) throw storageError;
      }
      const { error: rowError } = await supabase.from("media_assets").delete().eq("id", asset.id);
      if (rowError) throw rowError;
      onSelectionChange(selectedIds.filter((id) => id !== asset.id));
      await load();
    } catch {
      setError("Could not delete this asset. It may still be referenced or Storage access was denied.");
    }
  }

  function toggle(id: string) {
    onSelectionChange(selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id]);
  }

  return <section className="studio-media card" aria-label="Listing media library">
    <div className="studio-section-heading"><div><h3>Media library</h3><p>Upload property photos and videos, then select the assets for this draft.</p></div><span>{assets.length} files</span></div>
    <div className="studio-upload-zone">
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,video/mp4,video/quicktime,video/webm" multiple onChange={(event) => void uploadFiles(event.target.files)} />
      <strong>Choose photos or videos</strong>
      <small>Multiple files · JPG, PNG, WebP, GIF, HEIC, MP4, MOV, WebM · up to 100 MB each</small>
      {uploading.length > 0 && <><p role="status">{progress}{progressPercent !== null ? " " + progressPercent + "%" : ""}</p>
        {progressPercent !== null && <progress className="studio-upload-progress" value={progressPercent} max={100} aria-label="Upload progress" />}</>}
    </div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {loading ? <p className="listing-muted">Loading media…</p> : assets.length === 0 ? <p className="listing-muted">No uploaded files yet. External media URLs remain available through your listing records.</p> : (
      <div className="studio-media-grid">
        {assets.map((asset) => <article className={selectedIds.includes(asset.id) ? "studio-media-item is-selected" : "studio-media-item"} key={asset.id}>
          {selectionMode && <label className="studio-media-select"><input type="checkbox" checked={selectedIds.includes(asset.id)} onChange={() => toggle(asset.id)} /> Use in this draft</label>}
          {asset.previewUrl && asset.media_type === "image" ? <img src={asset.previewUrl} alt="Uploaded property media" loading="lazy" /> :
            asset.previewUrl && asset.media_type === "video" ? <video src={asset.previewUrl} controls preload="metadata" /> :
            <div className="studio-media-file">{asset.media_type === "video" ? "VIDEO" : "EXTERNAL MEDIA"}</div>}
          <div className="studio-media-meta"><strong>{typeof asset.metadata?.original_filename === "string" ? asset.metadata.original_filename : asset.media_type}</strong><small>{readableSize(asset.file_size_bytes)}</small></div>
          <button type="button" className="listing-text-button" onClick={() => void removeAsset(asset)}>Delete</button>
        </article>)}
      </div>
    )}
  </section>;
}
