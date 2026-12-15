"use client";

import { useMemo, useState } from "react";
import type { PortfolioProfile, PortfolioProject } from "@/lib/portfolio-schema";
import ConfirmDialog from "./ConfirmDialog";
import MediaLibraryModal from "./MediaLibraryModal";
import type { DraftUpdater } from "./types";

type ProjectsTabProps = {
  draft: PortfolioProfile;
  onUpdateDraft: DraftUpdater;
  onSaveDraft: (summary?: string) => Promise<void>;
  saving: boolean;
};

function createEmptyProject(order: number): PortfolioProject {
  return {
    id: `project-${Date.now()}`,
    title: "",
    description: "",
    tags: [],
    color: "#3b82f6",
    liveUrl: "",
    githubUrl: "",
    imageUrl: "",
    category: "Full-Stack",
    featured: false,
    status: "draft",
    visible: true,
    order,
  };
}

export default function ProjectsTab({
  draft,
  onUpdateDraft,
  onSaveDraft,
  saving,
}: ProjectsTabProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "published" | "draft" | "featured">("all");
  const [editing, setEditing] = useState<PortfolioProject | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [tagsInput, setTagsInput] = useState("");
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<PortfolioProject | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);

  const projects = useMemo(
    () => [...draft.projects].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [draft.projects],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter === "published" && (p.status === "draft" || p.visible === false)) return false;
      if (filter === "draft" && p.status !== "draft" && p.visible !== false) return false;
      if (filter === "featured" && !p.featured) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        (p.category ?? "").toLowerCase().includes(q)
      );
    });
  }, [projects, search, filter]);

  const openEditor = (project: PortfolioProject, createNew: boolean) => {
    setFormError("");
    setEditing({ ...project });
    setTagsInput(project.tags.join(", "));
    setIsNew(createNew);
  };

  const applyReorder = (id: string, direction: -1 | 1) => {
    const idx = projects.findIndex((p) => p.id === id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= projects.length) return;

    const next = [...projects];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    const normalized = next.map((item, i) => ({ ...item, order: i }));
    onUpdateDraft((prev) => ({ ...prev, projects: normalized }));
  };

  const toggleProjectField = (id: string, field: "featured" | "visible" | "status") => {
    onUpdateDraft((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== id) return p;
        if (field === "featured") return { ...p, featured: !p.featured };
        if (field === "visible") return { ...p, visible: p.visible === false };
        return { ...p, status: p.status === "draft" ? "published" : "draft" };
      }),
    }));
  };

  const saveEditor = () => {
    if (!editing) return;
    if (!editing.title.trim() || !editing.description.trim()) {
      setFormError("Title and description are required.");
      return;
    }
    const cleanId =
      editing.id
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, "-")
        .replace(/^-+|-+$/g, "") || `project-${Date.now()}`;
    if (isNew && projects.some((p) => p.id === cleanId)) {
      setFormError("A project with this ID already exists.");
      return;
    }

    const parsedTags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const finalized: PortfolioProject = {
      ...editing,
      id: cleanId,
      title: editing.title.trim(),
      description: editing.description.trim(),
      tags: parsedTags,
    };

    onUpdateDraft((prev) => {
      const nextList = isNew
        ? [...prev.projects, { ...finalized, order: prev.projects.length }]
        : prev.projects.map((p) => (p.id === finalized.id ? finalized : p));
      return { ...prev, projects: nextList };
    });
    setEditing(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    onUpdateDraft((prev) => ({
      ...prev,
      projects: prev.projects
        .filter((p) => p.id !== deleteTarget.id)
        .map((p, i) => ({ ...p, order: i })),
    }));
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white">Projects</h2>
          <p className="text-sm text-white/55">
            Create, edit, reorder, feature, and manage draft/published project states.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openEditor(createEmptyProject(projects.length), true)}
            className="border border-white/30 px-4 py-2 text-xs font-mono uppercase tracking-wider text-white hover:bg-white hover:text-black"
          >
            + Add Project
          </button>
          <button
            type="button"
            onClick={() => void onSaveDraft("Updated projects catalog.")}
            disabled={saving}
            className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase tracking-wider text-black hover:bg-white/85 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Draft"}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects by title, tag, or category..."
          className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white sm:max-w-sm"
        />
        <div className="flex flex-wrap gap-2">
          {(["all", "published", "draft", "featured"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`border px-3 py-1.5 text-xs font-mono uppercase tracking-wider ${
                filter === key
                  ? "border-white bg-white text-black"
                  : "border-white/20 text-white/70 hover:border-white/40"
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-white/10 bg-[#09090c] p-8 text-center text-sm text-white/50">
          No projects match the current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((project, idx) => {
            const isDraft = project.status === "draft";
            const isHidden = project.visible === false;
            return (
              <article
                key={project.id}
                className="flex flex-col gap-4 border border-white/15 bg-[#09090c] p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex items-start gap-4">
                  <div className="h-16 w-24 shrink-0 overflow-hidden border border-white/10 bg-black">
                    {project.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={project.imageUrl}
                        alt={project.title}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center font-mono text-[10px] text-white/30">
                        NO IMG
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-white/45">
                        #{String((project.order ?? idx) + 1).padStart(2, "0")}
                      </span>
                      <h3 className="text-base font-bold text-white">{project.title}</h3>
                      {project.featured && (
                        <span className="border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] uppercase text-amber-200">
                          Featured
                        </span>
                      )}
                      <span
                        className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${
                          isDraft || isHidden
                            ? "border-white/25 bg-white/5 text-white/60"
                            : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                        }`}
                      >
                        {isDraft ? "Draft" : isHidden ? "Hidden" : "Published"}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 max-w-2xl text-xs text-white/65">
                      {project.description}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {project.tags.map((tag) => (
                        <span
                          key={tag}
                          className="border border-white/15 px-2 py-0.5 font-mono text-[10px] text-white/70"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => applyReorder(project.id, -1)}
                    aria-label={`Move ${project.title} up`}
                    className="border border-white/20 px-2.5 py-1.5 font-mono text-xs text-white/80 hover:bg-white hover:text-black"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => applyReorder(project.id, 1)}
                    aria-label={`Move ${project.title} down`}
                    className="border border-white/20 px-2.5 py-1.5 font-mono text-xs text-white/80 hover:bg-white hover:text-black"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleProjectField(project.id, "featured")}
                    className="border border-white/20 px-2.5 py-1.5 font-mono text-[11px] uppercase text-white/80 hover:bg-white/10"
                  >
                    {project.featured ? "Unfeature" : "Feature"}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleProjectField(project.id, "status")}
                    className="border border-white/20 px-2.5 py-1.5 font-mono text-[11px] uppercase text-white/80 hover:bg-white/10"
                  >
                    {isDraft ? "Set Published" : "Set Draft"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditor(project, false)}
                    className="border border-white/30 px-3 py-1.5 font-mono text-[11px] uppercase text-white hover:bg-white hover:text-black"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(project)}
                    className="border border-red-400/35 px-3 py-1.5 font-mono text-[11px] uppercase text-red-200 hover:bg-red-500/20"
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editing && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={isNew ? "New Project" : "Edit Project"}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-white/20 bg-[#0b0b0f] p-6 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold uppercase tracking-wider">
                {isNew ? "Create Project" : `Edit: ${editing.title}`}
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
                  <span className="mb-1 block font-mono uppercase text-white/55">Title *</span>
                  <input
                    type="text"
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Slug ID *</span>
                  <input
                    type="text"
                    value={editing.id}
                    disabled={!isNew}
                    onChange={(e) => setEditing({ ...editing, id: e.target.value })}
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white disabled:opacity-50"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Category</span>
                  <input
                    type="text"
                    value={editing.category ?? ""}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                    placeholder="Full-Stack / AI"
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Accent Color</span>
                  <input
                    type="text"
                    value={editing.color}
                    onChange={(e) => setEditing({ ...editing, color: e.target.value })}
                    placeholder="#3b82f6"
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Status</span>
                  <select
                    value={editing.status ?? "published"}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        status: e.target.value === "draft" ? "draft" : "published",
                      })
                    }
                    className="w-full border border-white/15 bg-black px-3 py-2 text-sm text-white outline-none focus:border-white"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">Description *</span>
                <textarea
                  rows={4}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                />
              </label>

              <label className="block text-xs">
                <span className="mb-1 block font-mono uppercase text-white/55">
                  Technologies / Tags (comma separated)
                </span>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Next.js, TypeScript, PostgreSQL"
                  className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Live Demo URL</span>
                  <input
                    type="url"
                    value={editing.liveUrl}
                    onChange={(e) => setEditing({ ...editing, liveUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">GitHub URL</span>
                  <input
                    type="url"
                    value={editing.githubUrl}
                    onChange={(e) => setEditing({ ...editing, githubUrl: e.target.value })}
                    placeholder="https://github.com/..."
                    className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <label className="block text-xs">
                  <span className="mb-1 block font-mono uppercase text-white/55">Project Image URL</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editing.imageUrl ?? ""}
                      onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                      placeholder="/helpdesk.png"
                      className="flex-1 border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white"
                    />
                    <button
                      type="button"
                      onClick={() => setMediaOpen(true)}
                      className="border border-white/25 px-3 py-2 text-xs font-mono uppercase text-white hover:bg-white hover:text-black"
                    >
                      Browse / Upload
                    </button>
                  </div>
                </label>
                {editing.imageUrl && (
                  <div className="aspect-[16/9] max-h-40 overflow-hidden border border-white/10 bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={editing.imageUrl}
                      alt={editing.title}
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-6 pt-1 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.featured)}
                    onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                  />
                  <span>Featured Project</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editing.visible !== false}
                    onChange={(e) => setEditing({ ...editing, visible: e.target.checked })}
                  />
                  <span>Visible on Public Site</span>
                </label>
              </div>

              {formError && <p className="text-xs text-red-300">{formError}</p>}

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
                  onClick={saveEditor}
                  className="border border-white bg-white px-4 py-2 text-xs font-mono font-bold uppercase text-black hover:bg-white/85"
                >
                  Apply to Draft
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <MediaLibraryModal
        open={mediaOpen}
        filterKind="image"
        title="Select Project Screenshot"
        onSelect={(url) => {
          if (editing) setEditing({ ...editing, imageUrl: url });
        }}
        onClose={() => setMediaOpen(false)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Project"
        description={`Remove "${deleteTarget?.title ?? ""}" from your draft portfolio? You can publish or discard before committing live.`}
        confirmLabel="Delete Project"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
