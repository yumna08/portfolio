"use client";

import { useState } from "react";
import {
  DEFAULT_SITE_SETTINGS,
  type CmsDocument,
  type PortfolioProfile,
  type SiteSettings,
} from "@/lib/portfolio-schema";
import ConfirmDialog from "./ConfirmDialog";
import MediaLibraryModal from "./MediaLibraryModal";
import type { DraftUpdater } from "./types";

type SettingsBackupTabProps = {
  draft: PortfolioProfile;
  cmsVersion: number;
  onUpdateDraft: DraftUpdater;
  onSaveDraft: (summary?: string) => Promise<void>;
  onRestored: (cms: CmsDocument, message: string) => void;
  saving: boolean;
};

type ParsedBackupPreview = {
  format: string;
  exportedAt?: string;
  cms: CmsDocument;
  messagesCount: number;
  rawPayload: unknown;
};

export default function SettingsBackupTab({
  draft,
  cmsVersion,
  onUpdateDraft,
  onSaveDraft,
  onRestored,
  saving,
}: SettingsBackupTabProps) {
  const settings: SiteSettings = {
    ...DEFAULT_SITE_SETTINGS,
    ...(draft.siteSettings ?? {}),
  };

  const [mediaOpen, setMediaOpen] = useState(false);
  const [backupPreview, setBackupPreview] = useState<ParsedBackupPreview | null>(null);
  const [backupError, setBackupError] = useState("");
  const [backupMessage, setBackupMessage] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);

  const updateSettings = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) => {
    onUpdateDraft((prev) => ({
      ...prev,
      siteSettings: {
        ...DEFAULT_SITE_SETTINGS,
        ...(prev.siteSettings ?? {}),
        [key]: value,
      },
    }));
  };

  const handleBackupFile = async (file: File | null) => {
    setBackupError("");
    setBackupMessage("");
    setBackupPreview(null);
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        format?: string;
        exportedAt?: string;
        cms?: CmsDocument;
        messages?: unknown[];
      };

      if (parsed.format !== "folio-cms-backup-v1" || !parsed.cms) {
        throw new Error("Unsupported backup format. Expected folio-cms-backup-v1.");
      }

      setBackupPreview({
        format: parsed.format,
        exportedAt: parsed.exportedAt,
        cms: parsed.cms,
        messagesCount: Array.isArray(parsed.messages) ? parsed.messages.length : 0,
        rawPayload: parsed,
      });
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : "Invalid backup JSON file.");
    }
  };

  const performRestore = async () => {
    if (!backupPreview) return;
    setRestoring(true);
    setBackupError("");
    setBackupMessage("");
    try {
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(backupPreview.rawPayload as Record<string, unknown>),
          expectedVersion: cmsVersion,
        }),
      });
      const data = (await res.json()) as {
        cms?: CmsDocument;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.cms) {
        throw new Error(data.error || "Restore failed.");
      }
      setConfirmRestoreOpen(false);
      setBackupPreview(null);
      setBackupMessage(data.message || "Backup restored.");
      onRestored(data.cms, data.message || "Backup restored.");
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : "Restore failed.");
      setConfirmRestoreOpen(false);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white">
            Site Settings & Backups
          </h2>
          <p className="text-sm text-white/55">
            Configure SEO metadata, theme defaults, and export or restore full CMS backups.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSaveDraft("Updated site and SEO settings.")}
          disabled={saving}
          className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase tracking-wider text-black hover:bg-white/85 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Draft"}
        </button>
      </div>

      {/* SEO & Site Settings */}
      <section className="grid gap-6 border border-white/15 bg-[#09090c] p-5 lg:grid-cols-2">
        <div className="space-y-4">
          <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
            SEO & Metadata
          </h3>
          <label className="block text-xs">
            <span className="mb-1 block font-mono uppercase text-white/55">SEO Page Title *</span>
            <input
              type="text"
              value={settings.seoTitle}
              onChange={(e) => updateSettings("seoTitle", e.target.value)}
              className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-mono uppercase text-white/55">
              SEO Meta Description *
            </span>
            <textarea
              rows={3}
              value={settings.seoDescription}
              onChange={(e) => updateSettings("seoDescription", e.target.value)}
              className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="mb-1 block font-mono uppercase text-white/55">Default Theme</span>
              <select
                value={settings.defaultTheme}
                onChange={(e) =>
                  updateSettings(
                    "defaultTheme",
                    e.target.value === "classic" ? "classic" : "ticket",
                  )
                }
                className="w-full border border-white/15 bg-black px-3 py-2 text-sm text-white outline-none focus:border-white"
              >
                <option value="ticket">Ticket Theme</option>
                <option value="classic">Classic Dark Theme</option>
              </select>
            </label>
            <label className="flex items-center gap-2 pt-5 text-xs">
              <input
                type="checkbox"
                checked={settings.showAssistant}
                onChange={(e) => updateSettings("showAssistant", e.target.checked)}
              />
              <span>Show Public AI Assistant Widget</span>
            </label>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
            Open Graph Social Image
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={settings.ogImageUrl}
              onChange={(e) => updateSettings("ogImageUrl", e.target.value)}
              className="flex-1 border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
            />
            <button
              type="button"
              onClick={() => setMediaOpen(true)}
              className="border border-white/25 px-3 py-2 text-xs font-mono uppercase text-white hover:bg-white hover:text-black"
            >
              Browse
            </button>
          </div>
          {settings.ogImageUrl && (
            <div className="aspect-[1200/630] max-h-48 overflow-hidden border border-white/15 bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={settings.ogImageUrl}
                alt="Open Graph preview"
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="grid gap-6 border border-white/15 bg-[#09090c] p-5 lg:grid-cols-2">
        <div className="space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
            Export Backup
          </h3>
          <p className="text-sm text-white/65">
            Download a validated JSON snapshot of your draft/published portfolio, activity log, and contact inbox. Secrets and environment variables are never included.
          </p>
          <a
            href="/api/admin/backup"
            download
            className="inline-block border border-white bg-white px-4 py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-black transition hover:bg-white/85"
          >
            Download JSON Backup
          </a>
        </div>

        <div className="space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
            Restore from Backup
          </h3>
          <p className="text-sm text-white/65">
            Select a previously exported <code className="text-white">folio-cms-backup-v1</code> JSON file to validate and restore.
          </p>
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleBackupFile(e.target.files?.[0] || null)}
            className="block w-full border border-white/15 bg-black/50 px-3 py-2 text-xs text-white file:mr-3 file:border-0 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-black"
          />

          {backupPreview && (
            <div className="space-y-2 border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-100">
              <p className="font-mono font-bold uppercase">Backup Validated</p>
              <p>
                Projects (draft): {backupPreview.cms.draft.projects.length} · Messages:{" "}
                {backupPreview.messagesCount} · Source Version: v{backupPreview.cms.version}
              </p>
              <button
                type="button"
                onClick={() => setConfirmRestoreOpen(true)}
                className="mt-1 border border-amber-300 bg-amber-400 px-3 py-1.5 font-mono font-bold uppercase text-black hover:bg-amber-300"
              >
                Restore This Backup
              </button>
            </div>
          )}

          {backupMessage && <p className="text-xs text-emerald-300">{backupMessage}</p>}
          {backupError && <p className="text-xs text-red-300">{backupError}</p>}
        </div>
      </section>

      <MediaLibraryModal
        open={mediaOpen}
        filterKind="image"
        title="Select Open Graph Image"
        onSelect={(url) => updateSettings("ogImageUrl", url)}
        onClose={() => setMediaOpen(false)}
      />

      <ConfirmDialog
        open={confirmRestoreOpen}
        title="Restore CMS Backup"
        description="This will overwrite your current draft, published portfolio, and inbox messages with the selected backup file."
        confirmLabel="Restore Backup"
        busy={restoring}
        onConfirm={() => void performRestore()}
        onCancel={() => setConfirmRestoreOpen(false)}
      />
    </div>
  );
}
