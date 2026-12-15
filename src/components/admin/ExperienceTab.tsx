"use client";

import { useState } from "react";
import type { PortfolioExperience, PortfolioProfile } from "@/lib/portfolio-schema";
import ConfirmDialog from "./ConfirmDialog";
import type { DraftUpdater } from "./types";

type ExperienceTabProps = {
  draft: PortfolioProfile;
  onUpdateDraft: DraftUpdater;
  onSaveDraft: (summary?: string) => Promise<void>;
  saving: boolean;
};

function createEmptyExperience(order: number): PortfolioExperience {
  return {
    id: `exp-${Date.now()}`,
    role: "",
    company: "",
    type: "Full-Time",
    period: "",
    startDate: "",
    endDate: "Present",
    current: true,
    location: "",
    description: "",
    responsibilities: [],
    status: "published",
    visible: true,
    order,
  };
}

export default function ExperienceTab({
  draft,
  onUpdateDraft,
  onSaveDraft,
  saving,
}: ExperienceTabProps) {
  const [editing, setEditing] = useState<PortfolioExperience | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [respText, setRespText] = useState("");
  const [error, setError] = useState("");
  const [deleteIdx, setDeleteIdx] = useState<number | null>(null);

  const openNew = () => {
    const empty = createEmptyExperience(draft.experience.length);
    setEditing(empty);
    setEditingIndex(null);
    setRespText("");
    setError("");
  };

  const openEdit = (item: PortfolioExperience, index: number) => {
    setEditing({ ...item });
    setEditingIndex(index);
    setRespText((item.responsibilities ?? []).join("\n"));
    setError("");
  };

  const reorder = (index: number, dir: -1 | 1) => {
    const swap = index + dir;
    if (swap < 0 || swap >= draft.experience.length) return;
    const next = [...draft.experience];
    [next[index], next[swap]] = [next[swap], next[index]];
    onUpdateDraft((prev) => ({
      ...prev,
      experience: next.map((item, i) => ({ ...item, order: i })),
    }));
  };

  const applyEditor = () => {
    if (!editing) return;
    if (!editing.role.trim() || !editing.company.trim() || !editing.description.trim()) {
      setError("Role, company, and description are required.");
      return;
    }

    const start = (editing.startDate ?? "").trim();
    const end = editing.current ? "Present" : (editing.endDate ?? "").trim();
    const computedPeriod =
      editing.period.trim() ||
      (start && end ? `${start} – ${end}` : start || end || "Present");

    const responsibilities = respText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const finalized: PortfolioExperience = {
      ...editing,
      role: editing.role.trim(),
      company: editing.company.trim(),
      type: editing.type.trim() || "Full-Time",
      location: editing.location.trim() || draft.city,
      startDate: start,
      endDate: end,
      period: computedPeriod,
      description: editing.description.trim(),
      responsibilities,
    };

    onUpdateDraft((prev) => {
      const next =
        editingIndex === null
          ? [...prev.experience, { ...finalized, order: prev.experience.length }]
          : prev.experience.map((item, idx) => (idx === editingIndex ? finalized : item));
      return { ...prev, experience: next };
    });
    setEditing(null);
  };

  const confirmDelete = () => {
    if (deleteIdx === null) return;
    onUpdateDraft((prev) => ({
      ...prev,
      experience: prev.experience
        .filter((_, idx) => idx !== deleteIdx)
        .map((item, i) => ({ ...item, order: i })),
    }));
    setDeleteIdx(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white">Work Experience</h2>
          <p className="text-sm text-white/55">
            Manage roles, internships, dates, current position status, and responsibilities.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openNew}
            className="border border-white/30 px-4 py-2 text-xs font-mono uppercase tracking-wider text-white hover:bg-white hover:text-black"
          >
            + Add Experience
          </button>
          <button
            type="button"
            onClick={() => void onSaveDraft("Updated work experience.")}
            disabled={saving}
            className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase tracking-wider text-black hover:bg-white/85 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Draft"}
          </button>
        </div>
      </div>

      {draft.experience.length === 0 ? (
        <div className="border border-white/10 bg-[#09090c] p-8 text-center text-sm text-white/50">
          No experience entries yet.
        </div>
      ) : (
        <div className="space-y-3">
          {draft.experience.map((job, idx) => (
            <article
              key={job.id ?? `${job.company}-${job.role}-${idx}`}
              className="flex flex-col gap-4 border border-white/15 bg-[#09090c] p-5 sm:flex-row sm:items-start sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-white">{job.role}</h3>
                  <span className="border border-white/20 px-2 py-0.5 font-mono text-[10px] uppercase text-white/75">
                    {job.type}
                  </span>
                  {job.current && (
                    <span className="border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] uppercase text-emerald-200">
                      Current
                    </span>
                  )}
                  {(job.status === "draft" || job.visible === false) && (
                    <span className="border border-white/25 bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase text-white/60">
                      {job.status === "draft" ? "Draft" : "Hidden"}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-white/65">
                  {job.company} · {job.location} · <span className="font-mono">{job.period}</span>
                </p>
                <p className="mt-2 max-w-2xl text-sm text-white/80">{job.description}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => reorder(idx, -1)}
                  className="border border-white/20 px-2.5 py-1.5 font-mono text-xs text-white/80 hover:bg-white hover:text-black"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => reorder(idx, 1)}
                  className="border border-white/20 px-2.5 py-1.5 font-mono text-xs text-white/80 hover:bg-white hover:text-black"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(job, idx)}
                  className="border border-white/30 px-3 py-1.5 font-mono text-[11px] uppercase text-white hover:bg-white hover:text-black"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteIdx(idx)}
                  className="border border-red-400/35 px-3 py-1.5 font-mono text-[11px] uppercase text-red-200 hover:bg-red-500/20"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Experience"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-white/20 bg-[#0b0b0f] p-6 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold uppercase tracking-wider">
                {editingIndex === null ? "Add Experience" : "Edit Experience"}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="grid h-8 w-8 place-items-center border border-white/20 text-sm hover:bg-white hover:text-black"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Role *</span>
                  <input
                    type="text"
                    value={editing.role}
                    onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Company / Org *</span>
                  <input
                    type="text"
                    value={editing.company}
                    onChange={(e) => setEditing({ ...editing, company: e.target.value })}
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Employment Type *</span>
                  <input
                    type="text"
                    value={editing.type}
                    onChange={(e) => setEditing({ ...editing, type: e.target.value })}
                    placeholder="Internship / Backend / Freelance"
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Location *</span>
                  <input
                    type="text"
                    value={editing.location}
                    onChange={(e) => setEditing({ ...editing, location: e.target.value })}
                    placeholder="Addis Ababa, Ethiopia"
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Start Date</span>
                  <input
                    type="text"
                    value={editing.startDate ?? ""}
                    onChange={(e) => setEditing({ ...editing, startDate: e.target.value })}
                    placeholder="2025"
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">End Date</span>
                  <input
                    type="text"
                    value={editing.current ? "Present" : (editing.endDate ?? "")}
                    disabled={Boolean(editing.current)}
                    onChange={(e) => setEditing({ ...editing, endDate: e.target.value })}
                    placeholder="2026"
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white disabled:opacity-50"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Display Period</span>
                  <input
                    type="text"
                    value={editing.period}
                    onChange={(e) => setEditing({ ...editing, period: e.target.value })}
                    placeholder="2025 – Present"
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
              </div>

              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">
                  Summary & Achievements *
                </span>
                <textarea
                  rows={3}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                />
              </label>

              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">
                  Responsibilities (one per line, optional)
                </span>
                <textarea
                  rows={3}
                  value={respText}
                  onChange={(e) => setRespText(e.target.value)}
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                />
              </label>

              <div className="flex flex-wrap gap-6 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.current)}
                    onChange={(e) => setEditing({ ...editing, current: e.target.checked })}
                  />
                  <span>Current Position</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editing.visible !== false}
                    onChange={(e) => setEditing({ ...editing, visible: e.target.checked })}
                  />
                  <span>Visible on Public Site</span>
                </label>
                <select
                  value={editing.status ?? "published"}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      status: e.target.value === "draft" ? "draft" : "published",
                    })
                  }
                  className="border border-white/15 bg-black px-2 py-1 text-xs text-white"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>

              {error && <p className="text-xs text-red-300">{error}</p>}

              <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="border border-white/20 px-4 py-2 text-xs font-mono uppercase text-white/80 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={applyEditor}
                  className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase text-black hover:bg-white/85"
                >
                  Apply to Draft
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteIdx !== null}
        title="Delete Experience Entry"
        description="Remove this experience item from your draft portfolio?"
        confirmLabel="Delete Entry"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteIdx(null)}
      />
    </div>
  );
}
