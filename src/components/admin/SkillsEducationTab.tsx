"use client";

import { useMemo, useState } from "react";
import type {
  PortfolioEducation,
  PortfolioProfile,
  PortfolioSkill,
} from "@/lib/portfolio-schema";
import ConfirmDialog from "./ConfirmDialog";
import type { DraftUpdater } from "./types";

type SkillsEducationTabProps = {
  draft: PortfolioProfile;
  onUpdateDraft: DraftUpdater;
  onSaveDraft: (summary?: string) => Promise<void>;
  saving: boolean;
};

const SKILL_CATEGORIES = [
  "Languages",
  "Frontend",
  "Backend",
  "AI & RAG",
  "Databases",
  "Tools & DevOps",
  "Other",
];

export default function SkillsEducationTab({
  draft,
  onUpdateDraft,
  onSaveDraft,
  saving,
}: SkillsEducationTabProps) {
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillCategory, setNewSkillCategory] = useState("Frontend");
  const [newSkillProficiency, setNewSkillProficiency] = useState("");
  const [skillFilter, setSkillFilter] = useState("All");
  const [deleteSkillId, setDeleteSkillId] = useState<string | null>(null);

  const [editingEdu, setEditingEdu] = useState<PortfolioEducation | null>(null);
  const [eduIsNew, setEduIsNew] = useState(false);
  const [eduError, setEduError] = useState("");
  const [deleteEduId, setDeleteEduId] = useState<string | null>(null);

  const skillItems = useMemo(
    () => [...(draft.skillItems ?? [])].sort((a, b) => a.order - b.order),
    [draft.skillItems],
  );

  const educationItems = useMemo(
    () => [...(draft.educationItems ?? [])].sort((a, b) => a.order - b.order),
    [draft.educationItems],
  );

  const syncSkills = (nextItems: PortfolioSkill[]) => {
    const normalized = nextItems.map((item, idx) => ({ ...item, order: idx }));
    onUpdateDraft((prev) => ({
      ...prev,
      skillItems: normalized,
      skills: normalized.filter((s) => s.visible).map((s) => s.name),
    }));
  };

  const addSkill = () => {
    const name = newSkillName.trim();
    if (!name) return;
    const nextItem: PortfolioSkill = {
      id: `skill-${Date.now()}`,
      name,
      category: newSkillCategory.trim() || "Other",
      proficiency: newSkillProficiency.trim() || undefined,
      order: skillItems.length,
      visible: true,
    };
    syncSkills([...skillItems, nextItem]);
    setNewSkillName("");
    setNewSkillProficiency("");
  };

  const reorderSkill = (id: string, dir: -1 | 1) => {
    const idx = skillItems.findIndex((s) => s.id === id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= skillItems.length) return;
    const next = [...skillItems];
    [next[idx], next[swap]] = [next[swap], next[idx]];
    syncSkills(next);
  };

  const categories = useMemo(() => {
    const unique = Array.from(new Set(skillItems.map((s) => s.category)));
    return ["All", ...unique];
  }, [skillItems]);

  const filteredSkills = skillItems.filter((s) =>
    skillFilter === "All" ? true : s.category === skillFilter,
  );

  const syncEducation = (nextItems: PortfolioEducation[]) => {
    const normalized = nextItems.map((item, idx) => ({ ...item, order: idx }));
    const primary = normalized.find((e) => e.visible) ?? normalized[0];
    onUpdateDraft((prev) => ({
      ...prev,
      educationItems: normalized,
      education: primary
        ? {
            title: primary.degree,
            school: primary.institution,
            period: primary.endDate
              ? `${primary.startDate} – ${primary.endDate}`
              : primary.startDate,
          }
        : prev.education,
    }));
  };

  const openNewEducation = () => {
    setEduError("");
    setEduIsNew(true);
    setEditingEdu({
      id: `edu-${Date.now()}`,
      institution: "",
      degree: "",
      fieldOfStudy: "",
      startDate: "",
      endDate: "",
      description: "",
      visible: true,
      order: educationItems.length,
    });
  };

  const saveEducationEditor = () => {
    if (!editingEdu) return;
    if (!editingEdu.institution.trim() || !editingEdu.degree.trim()) {
      setEduError("Institution and degree are required.");
      return;
    }
    const clean: PortfolioEducation = {
      ...editingEdu,
      institution: editingEdu.institution.trim(),
      degree: editingEdu.degree.trim(),
      fieldOfStudy: editingEdu.fieldOfStudy?.trim() || "",
      startDate: editingEdu.startDate.trim(),
      endDate: editingEdu.endDate.trim(),
      description: editingEdu.description?.trim() || "",
    };
    const next = eduIsNew
      ? [...educationItems, clean]
      : educationItems.map((e) => (e.id === clean.id ? clean : e));
    syncEducation(next);
    setEditingEdu(null);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white">Skills & Education</h2>
          <p className="text-sm text-white/55">
            Organize technical skills by category and maintain education entries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSaveDraft("Updated skills and education.")}
          disabled={saving}
          className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase tracking-wider text-black hover:bg-white/85 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Draft"}
        </button>
      </div>

      {/* Skills Manager */}
      <section className="space-y-4 border border-white/15 bg-[#09090c] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
            Technical Skills ({skillItems.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSkillFilter(cat)}
                className={`border px-2.5 py-1 font-mono text-[10px] uppercase ${
                  skillFilter === cat
                    ? "border-white bg-white text-black"
                    : "border-white/20 text-white/70 hover:border-white/40"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 border border-white/10 bg-black/40 p-3 sm:grid-cols-[1.2fr_1fr_1fr_auto]">
          <input
            type="text"
            value={newSkillName}
            onChange={(e) => setNewSkillName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addSkill()}
            placeholder="Skill name (e.g. FastAPI)"
            className="border border-white/15 bg-black px-3 py-2 text-sm text-white outline-none focus:border-white"
          />
          <select
            value={newSkillCategory}
            onChange={(e) => setNewSkillCategory(e.target.value)}
            className="border border-white/15 bg-black px-3 py-2 text-sm text-white outline-none focus:border-white"
          >
            {SKILL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newSkillProficiency}
            onChange={(e) => setNewSkillProficiency(e.target.value)}
            placeholder="Proficiency (optional)"
            className="border border-white/15 bg-black px-3 py-2 text-sm text-white outline-none focus:border-white"
          />
          <button
            type="button"
            onClick={addSkill}
            className="border border-white/30 px-4 py-2 text-xs font-mono uppercase text-white hover:bg-white hover:text-black"
          >
            + Add
          </button>
        </div>

        <div className="divide-y divide-white/10 border border-white/10">
          {filteredSkills.map((skill) => (
            <div
              key={skill.id}
              className="flex flex-wrap items-center justify-between gap-3 bg-black/25 px-4 py-2.5 text-sm"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-white">{skill.name}</span>
                <span className="border border-white/15 px-2 py-0.5 font-mono text-[10px] uppercase text-white/65">
                  {skill.category}
                </span>
                {skill.proficiency && (
                  <span className="font-mono text-[11px] text-emerald-300">
                    {skill.proficiency}
                  </span>
                )}
                {!skill.visible && (
                  <span className="font-mono text-[10px] uppercase text-amber-300">Hidden</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => reorderSkill(skill.id, -1)}
                  className="border border-white/20 px-2 py-1 font-mono text-xs text-white/80 hover:bg-white hover:text-black"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => reorderSkill(skill.id, 1)}
                  className="border border-white/20 px-2 py-1 font-mono text-xs text-white/80 hover:bg-white hover:text-black"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() =>
                    syncSkills(
                      skillItems.map((s) =>
                        s.id === skill.id ? { ...s, visible: !s.visible } : s,
                      ),
                    )
                  }
                  className="border border-white/20 px-2.5 py-1 font-mono text-[10px] uppercase text-white/80 hover:bg-white/10"
                >
                  {skill.visible ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteSkillId(skill.id)}
                  className="border border-red-400/35 px-2.5 py-1 font-mono text-[10px] uppercase text-red-200 hover:bg-red-500/20"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Education Manager */}
      <section className="space-y-4 border border-white/15 bg-[#09090c] p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-white/70">
            Education ({educationItems.length})
          </h3>
          <button
            type="button"
            onClick={openNewEducation}
            className="border border-white/30 px-3 py-1.5 text-xs font-mono uppercase text-white hover:bg-white hover:text-black"
          >
            + Add Education
          </button>
        </div>

        <div className="space-y-3">
          {educationItems.map((edu) => (
            <article
              key={edu.id}
              className="flex flex-col gap-3 border border-white/10 bg-black/40 p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-bold text-white">{edu.degree}</h4>
                  {!edu.visible && (
                    <span className="border border-white/25 px-2 py-0.5 font-mono text-[10px] uppercase text-white/60">
                      Hidden
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-white/70">
                  {edu.institution}
                  {edu.fieldOfStudy ? ` · ${edu.fieldOfStudy}` : ""} ·{" "}
                  <span className="font-mono">
                    {edu.startDate}
                    {edu.endDate ? ` – ${edu.endDate}` : ""}
                  </span>
                </p>
                {edu.description && (
                  <p className="mt-2 text-xs text-white/65">{edu.description}</p>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEduError("");
                    setEduIsNew(false);
                    setEditingEdu({ ...edu });
                  }}
                  className="border border-white/30 px-3 py-1.5 font-mono text-[11px] uppercase text-white hover:bg-white hover:text-black"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteEduId(edu.id)}
                  className="border border-red-400/35 px-3 py-1.5 font-mono text-[11px] uppercase text-red-200 hover:bg-red-500/20"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {editingEdu && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Education"
        >
          <div className="w-full max-w-lg border border-white/20 bg-[#0b0b0f] p-6 text-white shadow-2xl">
            <h3 className="text-lg font-bold uppercase tracking-wider">
              {eduIsNew ? "Add Education" : "Edit Education"}
            </h3>
            <div className="mt-4 space-y-3">
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">Institution *</span>
                <input
                  type="text"
                  value={editingEdu.institution}
                  onChange={(e) =>
                    setEditingEdu({ ...editingEdu, institution: e.target.value })
                  }
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">Degree *</span>
                <input
                  type="text"
                  value={editingEdu.degree}
                  onChange={(e) => setEditingEdu({ ...editingEdu, degree: e.target.value })}
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">
                  Field of Study
                </span>
                <input
                  type="text"
                  value={editingEdu.fieldOfStudy ?? ""}
                  onChange={(e) =>
                    setEditingEdu({ ...editingEdu, fieldOfStudy: e.target.value })
                  }
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Start Date</span>
                  <input
                    type="text"
                    value={editingEdu.startDate}
                    onChange={(e) =>
                      setEditingEdu({ ...editingEdu, startDate: e.target.value })
                    }
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">
                    Graduation / End
                  </span>
                  <input
                    type="text"
                    value={editingEdu.endDate}
                    onChange={(e) =>
                      setEditingEdu({ ...editingEdu, endDate: e.target.value })
                    }
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </label>
              </div>
              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">Description</span>
                <textarea
                  rows={3}
                  value={editingEdu.description ?? ""}
                  onChange={(e) =>
                    setEditingEdu({ ...editingEdu, description: e.target.value })
                  }
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={editingEdu.visible}
                  onChange={(e) =>
                    setEditingEdu({ ...editingEdu, visible: e.target.checked })
                  }
                />
                <span>Visible on Public Site</span>
              </label>
              {eduError && <p className="text-xs text-red-300">{eduError}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingEdu(null)}
                  className="border border-white/20 px-4 py-2 text-xs font-mono uppercase text-white/80"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveEducationEditor}
                  className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase text-black"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteSkillId !== null}
        title="Delete Skill"
        description="Remove this skill from your draft portfolio?"
        confirmLabel="Delete Skill"
        onConfirm={() => {
          if (deleteSkillId) {
            syncSkills(skillItems.filter((s) => s.id !== deleteSkillId));
          }
          setDeleteSkillId(null);
        }}
        onCancel={() => setDeleteSkillId(null)}
      />

      <ConfirmDialog
        open={deleteEduId !== null}
        title="Delete Education Entry"
        description="Remove this education entry from your draft portfolio?"
        confirmLabel="Delete Education"
        onConfirm={() => {
          if (deleteEduId) {
            syncEducation(educationItems.filter((e) => e.id !== deleteEduId));
          }
          setDeleteEduId(null);
        }}
        onCancel={() => setDeleteEduId(null)}
      />
    </div>
  );
}
