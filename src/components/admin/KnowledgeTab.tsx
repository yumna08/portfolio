"use client";

import { useCallback, useEffect, useState } from "react";
import type { RagDocumentSummary } from "@/lib/portfolio-store";
import ConfirmDialog from "./ConfirmDialog";

type RagIndexStatus = {
  backend: "upstash-redis" | "local-filesystem";
  indexVersion: number;
  updatedAt: string | null;
  totalItems: number;
  embeddedItems: number;
  corpusChunks: number;
  embeddingProviderConfigured: boolean;
  needsSync: boolean;
  corruptedDetected: boolean;
  concurrencyModel: string;
};

export default function KnowledgeTab() {
  const [docs, setDocs] = useState<RagDocumentSummary[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<RagDocumentSummary | null>(null);

  const [indexStatus, setIndexStatus] = useState<RagIndexStatus | null>(null);
  const [indexing, setIndexing] = useState(false);
  const [indexMessage, setIndexMessage] = useState("");
  const [indexError, setIndexError] = useState("");

  const loadIndexStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/rag-index");
      if (!res.ok) return;
      const data = (await res.json()) as RagIndexStatus;
      setIndexStatus(data);
    } catch {
      // keep existing status
    }
  }, []);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/rag-upload");
      const data = (await res.json()) as {
        documents?: RagDocumentSummary[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Unable to load knowledge documents.");
      setDocs(data.documents ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load documents.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/admin/rag-upload").then(async (res) => {
        const data = (await res.json()) as {
          documents?: RagDocumentSummary[];
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || "Unable to load knowledge documents.");
        return data.documents ?? [];
      }),
      fetch("/api/admin/rag-index")
        .then(async (res) => (res.ok ? ((await res.json()) as RagIndexStatus) : null))
        .catch(() => null),
    ])
      .then(([list, idx]) => {
        if (!cancelled) {
          setDocs(list);
          if (idx) setIndexStatus(idx);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load documents.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const rebuildIndex = async (forceReembed = false) => {
    setIndexing(true);
    setIndexError("");
    setIndexMessage("");
    try {
      const res = await fetch("/api/admin/rag-index", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceReembed }),
      });
      const data = (await res.json()) as {
        message?: string;
        error?: string;
        indexStatus?: RagIndexStatus;
      };
      if (!res.ok) throw new Error(data.error || "Failed to rebuild RAG index.");
      if (data.indexStatus) setIndexStatus(data.indexStatus);
      setIndexMessage(data.message || "RAG index synchronized.");
    } catch (err) {
      setIndexError(err instanceof Error ? err.message : "Failed to rebuild RAG index.");
    } finally {
      setIndexing(false);
    }
  };

  const uploadDocument = async () => {
    if (!selectedFile) {
      setError("Please select a Markdown, TXT, or PDF file first.");
      return;
    }
    setUploading(true);
    setError("");
    setMessage("");
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await fetch("/api/admin/rag-upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Upload failed.");
      setMessage(data.message || "Document uploaded.");
      setSelectedFile(null);
      await Promise.all([loadDocuments(), loadIndexStatus()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError("");
    setMessage("");
    try {
      const res = await fetch(
        `/api/admin/rag-upload?id=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" },
      );
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Unable to delete document.");
      setMessage(data.message || "Document removed.");
      setDeleteTarget(null);
      await Promise.all([loadDocuments(), loadIndexStatus()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete document.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4">
        <h2 className="text-xl font-bold tracking-wide text-white">
          AI Assistant Knowledge Documents
        </h2>
        <p className="text-sm text-white/55">
          Upload and manage supplementary Markdown, TXT, or text-based PDF documents (max 2 MB) for RAG context.
        </p>
      </div>

      {indexStatus && (
        <section className="border border-white/15 bg-[#09090c] p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
                RAG Vector Index Status (v{indexStatus.indexVersion})
              </h3>
              <p className="mt-1 text-xs text-white/60">
                Indexed: {indexStatus.totalItems} / {indexStatus.corpusChunks} chunks · Embedded vectors:{" "}
                {indexStatus.embeddedItems} · Backend: {indexStatus.backend} · Embeddings API:{" "}
                {indexStatus.embeddingProviderConfigured ? "Configured" : "Not configured (lexical fallback)"}
              </p>
              {indexStatus.updatedAt && (
                <p className="mt-0.5 text-[11px] text-white/45">
                  Last synchronized: {new Date(indexStatus.updatedAt).toLocaleString()}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void rebuildIndex(false)}
                disabled={indexing}
                className="border border-white bg-white px-3 py-1.5 text-xs font-mono font-bold uppercase tracking-wider text-black hover:bg-white/85 disabled:opacity-50"
              >
                {indexing
                  ? "Indexing..."
                  : indexStatus.totalItems === 0
                    ? "Initialize Index"
                    : "Sync Index"}
              </button>
              <button
                type="button"
                onClick={() => void rebuildIndex(true)}
                disabled={indexing || !indexStatus.embeddingProviderConfigured}
                className="border border-white/25 px-3 py-1.5 text-xs font-mono uppercase text-white/85 hover:bg-white/10 disabled:opacity-40"
              >
                Force Re-embed
              </button>
            </div>
          </div>

          {indexStatus.needsSync && (
            <p className="mt-3 border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              {indexStatus.corruptedDetected
                ? "Corrupted index data was detected and safely bypassed. Click Sync Index to rebuild."
                : "Vector index is uninitialized or out of sync with published portfolio content. Click Initialize / Sync Index."}
            </p>
          )}
          {indexMessage && <p className="mt-3 text-xs text-emerald-300">{indexMessage}</p>}
          {indexError && <p className="mt-3 text-xs text-red-300">{indexError}</p>}
        </section>
      )}

      <section className="max-w-2xl border border-white/15 bg-[#09090c] p-5">
        <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
          Upload Document
        </h3>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            type="file"
            accept=".md,.markdown,.txt,.pdf,text/markdown,text/plain,application/pdf"
            onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
            className="flex-1 border border-white/15 bg-black/50 px-3 py-2 text-xs text-white file:mr-3 file:border-0 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-black"
          />
          <button
            type="button"
            onClick={() => void uploadDocument()}
            disabled={uploading}
            className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase tracking-wider text-black hover:bg-white/85 disabled:opacity-50"
          >
            {uploading ? "Uploading..." : "Upload Document"}
          </button>
        </div>
        {message && <p className="mt-3 text-xs text-emerald-300">{message}</p>}
        {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
      </section>

      <section className="border border-white/15 bg-[#09090c] p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
            Uploaded RAG Documents ({docs.length})
          </h3>
          <button
            type="button"
            onClick={() => void loadDocuments()}
            className="border border-white/20 px-3 py-1 text-xs font-mono uppercase text-white/80 hover:bg-white/10"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-white/50">Loading documents...</p>
        ) : docs.length === 0 ? (
          <p className="mt-4 text-sm text-white/50">No uploaded RAG documents found.</p>
        ) : (
          <div className="mt-4 divide-y divide-white/10 border border-white/10">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 bg-black/30 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-mono text-xs text-white">{doc.title}</p>
                  <p className="mt-0.5 text-[11px] text-white/45">
                    {(doc.sizeBytes / 1024).toFixed(1)} KB · Updated{" "}
                    {new Date(doc.updatedAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(doc)}
                  className="border border-red-400/35 px-3 py-1.5 font-mono text-[11px] uppercase text-red-200 hover:bg-red-500/20"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Remove RAG Document"
        description={`Delete "${deleteTarget?.title ?? ""}" from the AI assistant's uploaded knowledge files?`}
        confirmLabel="Remove Document"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
