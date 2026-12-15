"use client";

import { useEffect } from "react";
import { filterPublishedPortfolio, type PortfolioProfile } from "@/lib/portfolio-schema";
import ThemeShell from "@/components/ThemeShell";

type PreviewModalProps = {
  open: boolean;
  draft: PortfolioProfile;
  publishing: boolean;
  onPublish: () => void;
  onClose: () => void;
};

export default function PreviewModal({
  open,
  draft,
  publishing,
  onPublish,
  onClose,
}: PreviewModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const previewProfile = filterPublishedPortfolio(draft);

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col bg-black"
      role="dialog"
      aria-modal="true"
      aria-label="Draft Portfolio Preview"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/40 bg-[#12100b] px-4 py-3 text-white">
        <div className="flex items-center gap-3">
          <span className="border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-200">
            Draft Preview
          </span>
          <p className="text-xs text-white/75">
            Showing {previewProfile.projects.length} visible published project(s). Items marked Draft or Hidden are excluded.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPublish}
            disabled={publishing}
            className="border border-emerald-400/60 bg-emerald-500/20 px-4 py-1.5 font-mono text-xs font-bold uppercase text-emerald-100 hover:bg-emerald-500 hover:text-black disabled:opacity-50"
          >
            {publishing ? "Publishing..." : "Publish Live"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="border border-white/25 px-4 py-1.5 font-mono text-xs uppercase text-white hover:bg-white hover:text-black"
          >
            Exit Preview
          </button>
        </div>
      </div>

      <div className="relative flex-1 overflow-y-auto">
        <ThemeShell profile={previewProfile} />
      </div>
    </div>
  );
}
