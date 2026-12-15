"use client";

import { useState } from "react";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import MediaLibraryModal from "./MediaLibraryModal";
import type { DraftUpdater } from "./types";

type ProfileTabProps = {
  draft: PortfolioProfile;
  onUpdateDraft: DraftUpdater;
  onSaveDraft: (summary?: string) => Promise<void>;
  saving: boolean;
};

export default function ProfileTab({
  draft,
  onUpdateDraft,
  onSaveDraft,
  saving,
}: ProfileTabProps) {
  const [mediaTarget, setMediaTarget] = useState<"avatar" | "cv" | null>(null);

  const updateField = <K extends keyof PortfolioProfile>(
    key: K,
    value: PortfolioProfile[K],
  ) => {
    onUpdateDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateLink = (key: keyof PortfolioProfile["links"], value: string) => {
    onUpdateDraft((prev) => ({
      ...prev,
      links: { ...prev.links, [key]: value },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white">Profile & Contact</h2>
          <p className="text-sm text-white/55">
            Manage personal identity, biography, avatar, CV document, and social links.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSaveDraft("Updated profile information.")}
          disabled={saving}
          className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase tracking-wider text-black transition hover:bg-white/85 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Draft"}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 border border-white/15 bg-[#09090c] p-5">
          <h3 className="font-mono text-xs uppercase tracking-widest text-white/60">
            Identity & Bio
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="mb-1.5 block font-mono uppercase text-white/55">Full Name *</span>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => updateField("name", e.target.value)}
                className="w-full border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-white"
              />
            </label>
            <label className="block text-xs">
              <span className="mb-1.5 block font-mono uppercase text-white/55">Role / Title *</span>
              <input
                type="text"
                value={draft.role}
                onChange={(e) => updateField("role", e.target.value)}
                className="w-full border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-white"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="mb-1.5 block font-mono uppercase text-white/55">City *</span>
              <input
                type="text"
                value={draft.city}
                onChange={(e) => updateField("city", e.target.value)}
                className="w-full border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-white"
              />
            </label>
            <label className="block text-xs">
              <span className="mb-1.5 block font-mono uppercase text-white/55">Country / Region *</span>
              <input
                type="text"
                value={draft.location}
                onChange={(e) => updateField("location", e.target.value)}
                className="w-full border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-white"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="mb-1.5 block font-mono uppercase text-white/55">Email *</span>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => updateField("email", e.target.value)}
                className="w-full border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-white"
              />
            </label>
            <label className="block text-xs">
              <span className="mb-1.5 block font-mono uppercase text-white/55">Availability</span>
              <input
                type="text"
                value={draft.availability ?? ""}
                onChange={(e) => updateField("availability", e.target.value)}
                className="w-full border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-white"
              />
            </label>
          </div>

          <label className="block text-xs">
            <span className="mb-1.5 block font-mono uppercase text-white/55">Tagline *</span>
            <textarea
              rows={2}
              value={draft.tagline}
              onChange={(e) => updateField("tagline", e.target.value)}
              className="w-full border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-white"
            />
          </label>

          <label className="block text-xs">
            <span className="mb-1.5 block font-mono uppercase text-white/55">Biography *</span>
            <textarea
              rows={5}
              value={draft.bio}
              onChange={(e) => updateField("bio", e.target.value)}
              className="w-full border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-white"
            />
          </label>

          <label className="block text-xs">
            <span className="mb-1.5 block font-mono uppercase text-white/55">Engineering Approach *</span>
            <input
              type="text"
              value={draft.approach}
              onChange={(e) => updateField("approach", e.target.value)}
              className="w-full border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-white"
            />
          </label>
        </section>

        <div className="space-y-6">
          <section className="space-y-4 border border-white/15 bg-[#09090c] p-5">
            <h3 className="font-mono text-xs uppercase tracking-widest text-white/60">
              Profile Media & CV
            </h3>

            <div className="flex items-start gap-4">
              <div className="h-20 w-20 shrink-0 overflow-hidden border border-white/20 bg-black">
                {draft.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={draft.avatarUrl}
                    alt={draft.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center text-[10px] text-white/40">
                    No Image
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-2">
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">
                    Profile Image URL
                  </span>
                  <input
                    type="text"
                    value={draft.avatarUrl ?? ""}
                    onChange={(e) => updateField("avatarUrl", e.target.value)}
                    placeholder="/bestcarton.png"
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setMediaTarget("avatar")}
                  className="border border-white/25 px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider text-white/85 hover:bg-white hover:text-black"
                >
                  Upload / Choose Image
                </button>
              </div>
            </div>

            <div className="space-y-2 border-t border-white/10 pt-4">
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">
                  CV / Resume URL *
                </span>
                <input
                  type="text"
                  value={draft.cvUrl}
                  onChange={(e) => updateField("cvUrl", e.target.value)}
                  placeholder="/SIHAM_YIMAM_CV.pdf"
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMediaTarget("cv")}
                  className="border border-white/25 px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider text-white/85 hover:bg-white hover:text-black"
                >
                  Upload / Replace CV PDF
                </button>
                {draft.cvUrl && (
                  <a
                    href={draft.cvUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-white/15 px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider text-white/70 hover:text-white"
                  >
                    Preview CV ↗
                  </a>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-4 border border-white/15 bg-[#09090c] p-5">
            <h3 className="font-mono text-xs uppercase tracking-widest text-white/60">
              Social & External Links
            </h3>

            <label className="block text-xs">
              <span className="mb-1 block font-mono uppercase text-white/55">GitHub URL *</span>
              <input
                type="url"
                value={draft.links.github}
                onChange={(e) => updateLink("github", e.target.value)}
                className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
              />
            </label>

            <label className="block text-xs">
              <span className="mb-1 block font-mono uppercase text-white/55">LinkedIn URL *</span>
              <input
                type="url"
                value={draft.links.linkedin}
                onChange={(e) => updateLink("linkedin", e.target.value)}
                className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
              />
            </label>

            <label className="block text-xs">
              <span className="mb-1 block font-mono uppercase text-white/55">Telegram URL *</span>
              <input
                type="url"
                value={draft.links.telegram}
                onChange={(e) => updateLink("telegram", e.target.value)}
                className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">Personal Website</span>
                <input
                  type="url"
                  value={draft.links.website ?? ""}
                  onChange={(e) => updateLink("website", e.target.value)}
                  placeholder="https://siham.dev"
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">X / Twitter</span>
                <input
                  type="url"
                  value={draft.links.x ?? ""}
                  onChange={(e) => updateLink("x", e.target.value)}
                  placeholder="https://x.com/..."
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                />
              </label>
            </div>
          </section>
        </div>
      </div>

      <MediaLibraryModal
        open={mediaTarget !== null}
        filterKind={mediaTarget === "cv" ? "pdf" : "image"}
        title={mediaTarget === "cv" ? "Select or Upload CV PDF" : "Select or Upload Profile Image"}
        onSelect={(url) => {
          if (mediaTarget === "cv") updateField("cvUrl", url);
          if (mediaTarget === "avatar") updateField("avatarUrl", url);
        }}
        onClose={() => setMediaTarget(null)}
      />
    </div>
  );
}
