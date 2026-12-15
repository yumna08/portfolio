"use client";

import { useState } from "react";
import type {
  PortfolioAchievement,
  PortfolioCertification,
  PortfolioProfile,
} from "@/lib/portfolio-schema";
import ConfirmDialog from "./ConfirmDialog";
import MediaLibraryModal from "./MediaLibraryModal";
import type { DraftUpdater } from "./types";

type CredentialsTabProps = {
  draft: PortfolioProfile;
  onUpdateDraft: DraftUpdater;
  onSaveDraft: (summary?: string) => Promise<void>;
  saving: boolean;
};

export default function CredentialsTab({
  draft,
  onUpdateDraft,
  onSaveDraft,
  saving,
}: CredentialsTabProps) {
  const certs = draft.certifications ?? [];
  const achievements = draft.achievements ?? [];

  const [editingCert, setEditingCert] = useState<PortfolioCertification | null>(null);
  const [certIsNew, setCertIsNew] = useState(false);
  const [certError, setCertError] = useState("");
  const [deleteCertId, setDeleteCertId] = useState<string | null>(null);
  const [certMediaOpen, setCertMediaOpen] = useState(false);

  const [editingAch, setEditingAch] = useState<PortfolioAchievement | null>(null);
  const [achIsNew, setAchIsNew] = useState(false);
  const [achError, setAchError] = useState("");
  const [deleteAchId, setDeleteAchId] = useState<string | null>(null);

  const saveCertEditor = () => {
    if (!editingCert) return;
    if (!editingCert.title.trim() || !editingCert.issuer.trim()) {
      setCertError("Title and issuer are required.");
      return;
    }
    const clean: PortfolioCertification = {
      ...editingCert,
      title: editingCert.title.trim(),
      issuer: editingCert.issuer.trim(),
      date: editingCert.date.trim(),
      description: editingCert.description.trim(),
      url: editingCert.url.trim(),
      imageUrl: editingCert.imageUrl.trim(),
    };
    onUpdateDraft((prev) => {
      const list = prev.certifications ?? [];
      return {
        ...prev,
        certifications: certIsNew
          ? [...list, { ...clean, order: list.length }]
          : list.map((c) => (c.id === clean.id ? clean : c)),
      };
    });
    setEditingCert(null);
  };

  const saveAchEditor = () => {
    if (!editingAch) return;
    if (!editingAch.title.trim()) {
      setAchError("Achievement title is required.");
      return;
    }
    const clean: PortfolioAchievement = {
      ...editingAch,
      title: editingAch.title.trim(),
      issuer: editingAch.issuer.trim(),
      date: editingAch.date.trim(),
      description: editingAch.description.trim(),
      url: editingAch.url.trim(),
    };
    onUpdateDraft((prev) => {
      const list = prev.achievements ?? [];
      return {
        ...prev,
        achievements: achIsNew
          ? [...list, { ...clean, order: list.length }]
          : list.map((a) => (a.id === clean.id ? clean : a)),
      };
    });
    setEditingAch(null);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white">
            Certifications & Achievements
          </h2>
          <p className="text-sm text-white/55">
            Manage verified certifications, hackathon awards, and honors.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSaveDraft("Updated certifications and achievements.")}
          disabled={saving}
          className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase tracking-wider text-black hover:bg-white/85 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Draft"}
        </button>
      </div>

      {/* Certifications */}
      <section className="space-y-4 border border-white/15 bg-[#09090c] p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
            Certifications ({certs.length})
          </h3>
          <button
            type="button"
            onClick={() => {
              setCertError("");
              setCertIsNew(true);
              setEditingCert({
                id: `cert-${Date.now()}`,
                title: "",
                issuer: "",
                date: "",
                description: "",
                url: "",
                imageUrl: "",
                status: "published",
                visible: true,
                order: certs.length,
              });
            }}
            className="border border-white/30 px-3 py-1.5 text-xs font-mono uppercase text-white hover:bg-white hover:text-black"
          >
            + Add Certification
          </button>
        </div>

        {certs.length === 0 ? (
          <p className="text-sm text-white/45">No certifications added yet.</p>
        ) : (
          <div className="space-y-3">
            {certs.map((cert) => (
              <article
                key={cert.id}
                className="flex flex-col gap-3 border border-white/10 bg-black/40 p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold text-white">{cert.title}</h4>
                    <span
                      className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${
                        cert.status === "draft" || !cert.visible
                          ? "border-white/25 text-white/60"
                          : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                      }`}
                    >
                      {cert.status === "draft" ? "Draft" : cert.visible ? "Published" : "Hidden"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-white/65">
                    {cert.issuer}
                    {cert.date ? ` · ${cert.date}` : ""}
                  </p>
                  {cert.description && (
                    <p className="mt-2 text-xs text-white/75">{cert.description}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCertError("");
                      setCertIsNew(false);
                      setEditingCert({ ...cert });
                    }}
                    className="border border-white/30 px-3 py-1.5 font-mono text-[11px] uppercase text-white hover:bg-white hover:text-black"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteCertId(cert.id)}
                    className="border border-red-400/35 px-3 py-1.5 font-mono text-[11px] uppercase text-red-200 hover:bg-red-500/20"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Achievements */}
      <section className="space-y-4 border border-white/15 bg-[#09090c] p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
            Achievements & Awards ({achievements.length})
          </h3>
          <button
            type="button"
            onClick={() => {
              setAchError("");
              setAchIsNew(true);
              setEditingAch({
                id: `ach-${Date.now()}`,
                title: "",
                issuer: "",
                date: "",
                description: "",
                url: "",
                status: "published",
                visible: true,
                order: achievements.length,
              });
            }}
            className="border border-white/30 px-3 py-1.5 text-xs font-mono uppercase text-white hover:bg-white hover:text-black"
          >
            + Add Achievement
          </button>
        </div>

        {achievements.length === 0 ? (
          <p className="text-sm text-white/45">No achievements added yet.</p>
        ) : (
          <div className="space-y-3">
            {achievements.map((ach) => (
              <article
                key={ach.id}
                className="flex flex-col gap-3 border border-white/10 bg-black/40 p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold text-white">{ach.title}</h4>
                    <span
                      className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${
                        ach.status === "draft" || !ach.visible
                          ? "border-white/25 text-white/60"
                          : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                      }`}
                    >
                      {ach.status === "draft" ? "Draft" : ach.visible ? "Published" : "Hidden"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-white/65">
                    {ach.issuer}
                    {ach.date ? ` · ${ach.date}` : ""}
                  </p>
                  {ach.description && (
                    <p className="mt-2 text-xs text-white/75">{ach.description}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAchError("");
                      setAchIsNew(false);
                      setEditingAch({ ...ach });
                    }}
                    className="border border-white/30 px-3 py-1.5 font-mono text-[11px] uppercase text-white hover:bg-white hover:text-black"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteAchId(ach.id)}
                    className="border border-red-400/35 px-3 py-1.5 font-mono text-[11px] uppercase text-red-200 hover:bg-red-500/20"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {editingCert && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Certification"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-white/20 bg-[#0b0b0f] p-6 text-white shadow-2xl">
            <h3 className="text-lg font-bold uppercase tracking-wider">
              {certIsNew ? "Add Certification" : "Edit Certification"}
            </h3>
            <div className="mt-4 space-y-3">
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">Title *</span>
                <input
                  type="text"
                  value={editingCert.title}
                  onChange={(e) => setEditingCert({ ...editingCert, title: e.target.value })}
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Issuer *</span>
                  <input
                    type="text"
                    value={editingCert.issuer}
                    onChange={(e) => setEditingCert({ ...editingCert, issuer: e.target.value })}
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Date</span>
                  <input
                    type="text"
                    value={editingCert.date}
                    onChange={(e) => setEditingCert({ ...editingCert, date: e.target.value })}
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </label>
              </div>
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">Description</span>
                <textarea
                  rows={3}
                  value={editingCert.description}
                  onChange={(e) =>
                    setEditingCert({ ...editingCert, description: e.target.value })
                  }
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">
                  Credential URL
                </span>
                <input
                  type="url"
                  value={editingCert.url}
                  onChange={(e) => setEditingCert({ ...editingCert, url: e.target.value })}
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <div className="space-y-1">
                <span className="block font-mono text-xs uppercase text-white/55">
                  Certificate Image
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editingCert.imageUrl}
                    onChange={(e) =>
                      setEditingCert({ ...editingCert, imageUrl: e.target.value })
                    }
                    className="flex-1 border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setCertMediaOpen(true)}
                    className="border border-white/25 px-3 py-2 text-xs font-mono uppercase text-white"
                  >
                    Browse
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingCert.visible}
                    onChange={(e) =>
                      setEditingCert({ ...editingCert, visible: e.target.checked })
                    }
                  />
                  <span>Visible</span>
                </label>
                <select
                  value={editingCert.status}
                  onChange={(e) =>
                    setEditingCert({
                      ...editingCert,
                      status: e.target.value === "draft" ? "draft" : "published",
                    })
                  }
                  className="border border-white/15 bg-black px-2 py-1 text-xs text-white"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              {certError && <p className="text-xs text-red-300">{certError}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCert(null)}
                  className="border border-white/20 px-4 py-2 text-xs font-mono uppercase text-white/80"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveCertEditor}
                  className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase text-black"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingAch && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Achievement"
        >
          <div className="w-full max-w-lg border border-white/20 bg-[#0b0b0f] p-6 text-white shadow-2xl">
            <h3 className="text-lg font-bold uppercase tracking-wider">
              {achIsNew ? "Add Achievement" : "Edit Achievement"}
            </h3>
            <div className="mt-4 space-y-3">
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">Title *</span>
                <input
                  type="text"
                  value={editingAch.title}
                  onChange={(e) => setEditingAch({ ...editingAch, title: e.target.value })}
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Issuer / Org</span>
                  <input
                    type="text"
                    value={editingAch.issuer}
                    onChange={(e) => setEditingAch({ ...editingAch, issuer: e.target.value })}
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Date</span>
                  <input
                    type="text"
                    value={editingAch.date}
                    onChange={(e) => setEditingAch({ ...editingAch, date: e.target.value })}
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </label>
              </div>
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">Description</span>
                <textarea
                  rows={3}
                  value={editingAch.description}
                  onChange={(e) =>
                    setEditingAch({ ...editingAch, description: e.target.value })
                  }
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">Reference URL</span>
                <input
                  type="url"
                  value={editingAch.url}
                  onChange={(e) => setEditingAch({ ...editingAch, url: e.target.value })}
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingAch.visible}
                    onChange={(e) =>
                      setEditingAch({ ...editingAch, visible: e.target.checked })
                    }
                  />
                  <span>Visible</span>
                </label>
                <select
                  value={editingAch.status}
                  onChange={(e) =>
                    setEditingAch({
                      ...editingAch,
                      status: e.target.value === "draft" ? "draft" : "published",
                    })
                  }
                  className="border border-white/15 bg-black px-2 py-1 text-xs text-white"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              {achError && <p className="text-xs text-red-300">{achError}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAch(null)}
                  className="border border-white/20 px-4 py-2 text-xs font-mono uppercase text-white/80"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveAchEditor}
                  className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase text-black"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <MediaLibraryModal
        open={certMediaOpen}
        filterKind="image"
        title="Select Certificate Image"
        onSelect={(url) => {
          if (editingCert) setEditingCert({ ...editingCert, imageUrl: url });
        }}
        onClose={() => setCertMediaOpen(false)}
      />

      <ConfirmDialog
        open={deleteCertId !== null}
        title="Delete Certification"
        description="Remove this certification from your draft portfolio?"
        confirmLabel="Delete Certification"
        onConfirm={() => {
          if (deleteCertId) {
            onUpdateDraft((prev) => ({
              ...prev,
              certifications: (prev.certifications ?? []).filter(
                (c) => c.id !== deleteCertId,
              ),
            }));
          }
          setDeleteCertId(null);
        }}
        onCancel={() => setDeleteCertId(null)}
      />

      <ConfirmDialog
        open={deleteAchId !== null}
        title="Delete Achievement"
        description="Remove this achievement from your draft portfolio?"
        confirmLabel="Delete Achievement"
        onConfirm={() => {
          if (deleteAchId) {
            onUpdateDraft((prev) => ({
              ...prev,
              achievements: (prev.achievements ?? []).filter((a) => a.id !== deleteAchId),
            }));
          }
          setDeleteAchId(null);
        }}
        onCancel={() => setDeleteAchId(null)}
      />
    </div>
  );
}
