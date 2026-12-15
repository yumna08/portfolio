"use client";

import { useEffect, useState } from "react";
import type { MediaAssetItem } from "@/lib/media-store";

type MediaLibraryModalProps = {
  open: boolean;
  filterKind?: "image" | "pdf" | "all";
  title?: string;
  onSelect: (url: string) => void;
  onClose: () => void;
};

export default function MediaLibraryModal({
  open,
  filterKind = "all",
  title = "Media & Document Library",
  onSelect,
  onClose,
}: MediaLibraryModalProps) {
  const [assets, setAssets] = useState<MediaAssetItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/admin/media")
      .then(async (res) => {
        const data = (await res.json()) as { assets?: MediaAssetItem[]; error?: string };
        if (!res.ok) throw new Error(data.error || "Unable to load media library.");
        return data.assets ?? [];
      })
      .then((list) => {
        if (!cancelled) {
          setAssets(list);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load media library.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const visibleAssets = assets.filter((item) =>
    filterKind === "all" ? true : item.kind === filterKind,
  );

  const handleUpload = async () => {
    if (!selectedFile) {
      setError("Please select a file first.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await fetch("/api/admin/media", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { asset?: MediaAssetItem; error?: string };
      if (!res.ok || !data.asset) {
        throw new Error(data.error || "Upload failed.");
      }
      setAssets((prev) => [data.asset!, ...prev]);
      setSelectedFile(null);
      onSelect(data.asset.url);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (name: string) => {
    setError("");
    try {
      const res = await fetch(`/api/admin/media?name=${encodeURIComponent(name)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Delete failed.");
      setAssets((prev) => prev.filter((item) => item.name !== name));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const acceptTypes =
    filterKind === "pdf"
      ? ".pdf,application/pdf"
      : filterKind === "image"
        ? ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
        : ".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf";

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col border border-white/20 bg-[#0a0a0d] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h3 className="text-base font-bold uppercase tracking-wider">{title}</h3>
            <p className="mt-1 text-xs text-white/50">
              Upload PNG, JPG, WEBP, or PDF (max 5 MB) or pick an existing asset.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close media library"
            className="grid h-9 w-9 place-items-center border border-white/20 text-sm hover:bg-white hover:text-black"
          >
            ✕
          </button>
        </div>

        <div className="border-b border-white/10 bg-white/[0.02] px-6 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="file"
              accept={acceptTypes}
              onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
              className="flex-1 border border-white/15 bg-black/50 px-3 py-2 text-xs text-white file:mr-3 file:border-0 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-black"
            />
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading || !selectedFile}
              className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase tracking-wider text-black transition hover:bg-white/85 disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload & Select"}
            </button>
          </div>
          {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <p className="text-sm text-white/50">Loading assets...</p>
          ) : visibleAssets.length === 0 ? (
            <p className="text-sm text-white/50">No matching assets found.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {visibleAssets.map((asset) => (
                <div
                  key={asset.url}
                  className="flex flex-col justify-between border border-white/15 bg-black/40 p-3"
                >
                  <div>
                    {asset.kind === "image" ? (
                      <div className="aspect-[16/10] w-full overflow-hidden border border-white/10 bg-black">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={asset.url}
                          alt={asset.name}
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-[16/10] w-full items-center justify-center border border-white/10 bg-white/5 font-mono text-xs uppercase tracking-widest text-white/70">
                        PDF DOCUMENT
                      </div>
                    )}
                    <p className="mt-2 truncate font-mono text-xs text-white/90" title={asset.name}>
                      {asset.name}
                    </p>
                    <p className="text-[11px] text-white/45">
                      {(asset.sizeBytes / 1024).toFixed(1)} KB · {asset.source}
                    </p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(asset.url);
                        onClose();
                      }}
                      className="flex-1 border border-white/30 bg-white/10 px-2.5 py-1.5 text-[11px] font-mono uppercase tracking-wider text-white hover:bg-white hover:text-black"
                    >
                      Select
                    </button>
                    {asset.source === "upload" && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(asset.name)}
                        className="border border-red-400/40 px-2.5 py-1.5 text-[11px] font-mono uppercase text-red-200 hover:bg-red-500/20"
                      >
                        Del
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
