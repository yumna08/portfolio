"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { StorageDiagnostics } from "@/lib/cms-store";
import type { CmsDocument, PortfolioProfile } from "@/lib/portfolio-schema";
import ConfirmDialog from "./admin/ConfirmDialog";
import CredentialsTab from "./admin/CredentialsTab";
import ExperienceTab from "./admin/ExperienceTab";
import KnowledgeTab from "./admin/KnowledgeTab";
import MessagesTab from "./admin/MessagesTab";
import OverviewTab from "./admin/OverviewTab";
import PreviewModal from "./admin/PreviewModal";
import ProfileTab from "./admin/ProfileTab";
import ProjectsTab from "./admin/ProjectsTab";
import SettingsBackupTab from "./admin/SettingsBackupTab";
import SkillsEducationTab from "./admin/SkillsEducationTab";
import type { AdminBootstrapData, AdminTab, MessageStats } from "./admin/types";

type AdminPanelProps = {
  initialCms: CmsDocument;
  initialStorage: StorageDiagnostics;
  initialMessageStats: MessageStats;
  authorized?: boolean;
  adminConfigured?: boolean;
};

const NAV_ITEMS: { id: AdminTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "profile", label: "Profile & CV" },
  { id: "projects", label: "Projects" },
  { id: "experience", label: "Experience" },
  { id: "skills", label: "Skills & Education" },
  { id: "credentials", label: "Certifications & Awards" },
  { id: "messages", label: "Inbox" },
  { id: "knowledge", label: "AI Knowledge" },
  { id: "settings", label: "Settings & Backup" },
];

export default function AdminPanel({
  initialCms,
  initialStorage,
  initialMessageStats,
  authorized = false,
  adminConfigured = true,
}: AdminPanelProps) {
  const [isAuthorized, setIsAuthorized] = useState(authorized);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [cms, setCms] = useState<CmsDocument>(initialCms);
  const [draft, setDraft] = useState<PortfolioProfile>(initialCms.draft);
  const [storage, setStorage] = useState<StorageDiagnostics>(initialStorage);
  const [messageStats, setMessageStats] = useState<MessageStats>(initialMessageStats);

  const [secret, setSecret] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const hasUnsavedEdits = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(cms.draft),
    [draft, cms.draft],
  );

  const hasUnpublishedChanges = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(cms.published),
    [draft, cms.published],
  );

  useEffect(() => {
    if (!hasUnsavedEdits) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedEdits]);

  const refreshCms = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/cms");
      if (!res.ok) return;
      const data = (await res.json()) as AdminBootstrapData;
      setCms(data.cms);
      setDraft(data.cms.draft);
      setStorage(data.storage);
      setMessageStats(data.messageStats);
    } catch {
      // keep current state on transient failure
    }
  }, []);

  const signIn = async () => {
    setError("");
    setNotice("");
    setSigningIn(true);
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret }),
      });

      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(data.error || "Invalid credentials.");
      }

      setIsAuthorized(true);
      setSecret("");
      await refreshCms();
      setNotice(data.message || "Signed in.");
    } catch (thrown) {
      setIsAuthorized(false);
      setError(thrown instanceof Error ? thrown.message : "Invalid credentials.");
    } finally {
      setSigningIn(false);
    }
  };

  const signOut = async () => {
    await fetch("/api/admin/session", { method: "DELETE" });
    window.location.reload();
  };

  const saveDraft = useCallback(
    async (summary?: string): Promise<boolean> => {
      setSaving(true);
      setError("");
      setNotice("");
      try {
        const res = await fetch("/api/admin/cms", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            draft,
            expectedVersion: cms.version,
            summary,
          }),
        });
        const data = (await res.json()) as {
          cms?: CmsDocument;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.cms) {
          throw new Error(data.error || "Unable to save draft.");
        }
        setCms(data.cms);
        setDraft(data.cms.draft);
        setNotice(data.message || "Draft saved.");
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to save draft.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [draft, cms.version],
  );

  const publishLive = async () => {
    setPublishing(true);
    setError("");
    setNotice("");
    try {
      let currentVersion = cms.version;
      if (hasUnsavedEdits) {
        const saveRes = await fetch("/api/admin/cms", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            draft,
            expectedVersion: currentVersion,
            summary: "Saved draft prior to publishing.",
          }),
        });
        const saveData = (await saveRes.json()) as {
          cms?: CmsDocument;
          error?: string;
        };
        if (!saveRes.ok || !saveData.cms) {
          throw new Error(saveData.error || "Unable to save pending edits before publish.");
        }
        currentVersion = saveData.cms.version;
        setCms(saveData.cms);
      }

      const res = await fetch("/api/admin/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          expectedVersion: currentVersion,
        }),
      });
      const data = (await res.json()) as {
        cms?: CmsDocument;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.cms) {
        throw new Error(data.error || "Unable to publish.");
      }
      setCms(data.cms);
      setDraft(data.cms.draft);
      setPreviewOpen(false);
      setNotice(data.message || "Published live.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to publish.");
    } finally {
      setPublishing(false);
    }
  };

  const discardDraft = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "discard",
          expectedVersion: cms.version,
        }),
      });
      const data = (await res.json()) as {
        cms?: CmsDocument;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.cms) {
        throw new Error(data.error || "Unable to discard draft.");
      }
      setCms(data.cms);
      setDraft(data.cms.draft);
      setDiscardDialogOpen(false);
      setNotice(data.message || "Draft reverted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to discard draft.");
      setDiscardDialogOpen(false);
    } finally {
      setSaving(false);
    }
  };

  if (!adminConfigured) {
    return (
      <main className="min-h-screen bg-black px-4 py-10 text-white">
        <section className="mx-auto max-w-xl border border-amber-400/30 bg-amber-500/10 p-6">
          <h1 className="text-2xl font-black uppercase tracking-[0.16em]">Admin Not Configured</h1>
          <p className="mt-3 text-sm leading-7 text-white/70">
            Add <code className="text-white">ADMIN_SECRET=your-strong-password</code> to{" "}
            <code className="text-white">.env.local</code>, restart the server, then reload this
            page.
          </p>
        </section>
      </main>
    );
  }

  if (!isAuthorized) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black px-4 py-10 text-white">
        <section className="w-full max-w-md border border-white/15 bg-[#070709] p-6 shadow-2xl">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.35em] text-white/40">
            {"// Admin Login"}
          </p>
          <h1 className="text-2xl font-black uppercase tracking-[0.18em]">Portfolio CMS</h1>
          <p className="mt-2 text-sm leading-6 text-white/60">
            Sign in with your administrator secret to manage portfolio content, inbox messages, and AI knowledge.
          </p>
          <input
            type="password"
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && void signIn()}
            placeholder="Admin secret"
            aria-label="Admin secret"
            className="mt-5 w-full border border-white/15 bg-black/60 px-4 py-3 text-white outline-none focus:border-white"
          />
          <button
            type="button"
            onClick={() => void signIn()}
            disabled={signingIn || !secret}
            className="mt-4 w-full border border-white bg-white px-4 py-3 text-xs font-mono font-bold uppercase tracking-widest text-black transition hover:bg-white/85 disabled:opacity-50"
          >
            {signingIn ? "Signing In..." : "Sign In"}
          </button>
          {(notice || error) && (
            <div
              className={`mt-4 border p-3 text-xs ${
                error
                  ? "border-red-400/35 bg-red-500/10 text-red-100"
                  : "border-emerald-400/35 bg-emerald-500/10 text-emerald-100"
              }`}
            >
              {error || notice}
            </div>
          )}
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#050507] text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-white/15 bg-[#09090c]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation"
              className="border border-white/20 px-2.5 py-1.5 font-mono text-xs lg:hidden"
            >
              ☰
            </button>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/40">
                Folio CMS · v{cms.version}
              </p>
              <h1 className="text-base font-black uppercase tracking-wider">
                {draft.name} Admin
              </h1>
            </div>

            {hasUnsavedEdits ? (
              <span className="border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[10px] uppercase text-amber-200">
                Unsaved Edits
              </span>
            ) : hasUnpublishedChanges ? (
              <span className="border border-sky-400/50 bg-sky-500/15 px-2.5 py-0.5 font-mono text-[10px] uppercase text-sky-200">
                Unpublished Draft
              </span>
            ) : (
              <span className="border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] uppercase text-emerald-200">
                Synced Live
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="border border-white/25 px-3 py-1.5 font-mono text-xs uppercase text-white hover:bg-white hover:text-black"
            >
              Preview
            </button>
            {hasUnpublishedChanges && (
              <button
                type="button"
                onClick={() => setDiscardDialogOpen(true)}
                className="border border-white/20 px-3 py-1.5 font-mono text-xs uppercase text-white/75 hover:border-white/50 hover:text-white"
              >
                Discard Draft
              </button>
            )}
            <button
              type="button"
              onClick={() => void saveDraft()}
              disabled={saving || !hasUnsavedEdits}
              className="border border-white/30 px-3 py-1.5 font-mono text-xs uppercase text-white hover:bg-white hover:text-black disabled:opacity-40"
            >
              {saving ? "Saving..." : "Save Draft"}
            </button>
            <button
              type="button"
              onClick={() => void publishLive()}
              disabled={publishing || !hasUnpublishedChanges}
              className="border border-emerald-400/60 bg-emerald-500/20 px-3 py-1.5 font-mono text-xs font-bold uppercase text-emerald-100 hover:bg-emerald-500 hover:text-black disabled:opacity-40"
            >
              {publishing ? "Publishing..." : "Publish Live"}
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="border border-white/20 px-3 py-1.5 font-mono text-xs uppercase text-white/75 hover:bg-white hover:text-black"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[240px_1fr]">
        {/* Sidebar Navigation */}
        <aside
          className={`${
            mobileMenuOpen ? "block" : "hidden"
          } border border-white/15 bg-[#09090c] p-3 lg:block lg:self-start lg:sticky lg:top-20`}
        >
          <nav aria-label="Admin sections" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              const badge =
                item.id === "messages" && messageStats.unreadCount > 0
                  ? messageStats.unreadCount
                  : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-2.5 text-left font-mono text-xs uppercase tracking-wider transition ${
                    active
                      ? "bg-white font-bold text-black"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span>{item.label}</span>
                  {badge !== null && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] ${
                        active ? "bg-black text-white" : "bg-emerald-500 text-black font-bold"
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 space-y-5">
          {(notice || error) && (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 border px-4 py-3 text-sm ${
                error
                  ? "border-red-400/40 bg-red-500/10 text-red-100"
                  : "border-emerald-400/40 bg-emerald-500/10 text-emerald-100"
              }`}
            >
              <span>{error || notice}</span>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setNotice("");
                }}
                className="font-mono text-xs opacity-70 hover:opacity-100"
              >
                ✕
              </button>
            </div>
          )}

          {activeTab === "overview" && (
            <OverviewTab
              cms={{ ...cms, draft }}
              storage={storage}
              messageStats={messageStats}
              hasUnpublishedChanges={hasUnpublishedChanges}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenPreview={() => setPreviewOpen(true)}
              onPublish={() => void publishLive()}
              publishing={publishing}
            />
          )}

          {activeTab === "profile" && (
            <ProfileTab
              draft={draft}
              onUpdateDraft={setDraft}
              onSaveDraft={async (summary) => {
                await saveDraft(summary);
              }}
              saving={saving}
            />
          )}

          {activeTab === "projects" && (
            <ProjectsTab
              draft={draft}
              onUpdateDraft={setDraft}
              onSaveDraft={async (summary) => {
                await saveDraft(summary);
              }}
              saving={saving}
            />
          )}

          {activeTab === "experience" && (
            <ExperienceTab
              draft={draft}
              onUpdateDraft={setDraft}
              onSaveDraft={async (summary) => {
                await saveDraft(summary);
              }}
              saving={saving}
            />
          )}

          {activeTab === "skills" && (
            <SkillsEducationTab
              draft={draft}
              onUpdateDraft={setDraft}
              onSaveDraft={async (summary) => {
                await saveDraft(summary);
              }}
              saving={saving}
            />
          )}

          {activeTab === "credentials" && (
            <CredentialsTab
              draft={draft}
              onUpdateDraft={setDraft}
              onSaveDraft={async (summary) => {
                await saveDraft(summary);
              }}
              saving={saving}
            />
          )}

          {activeTab === "messages" && (
            <MessagesTab onStatsChange={setMessageStats} />
          )}

          {activeTab === "knowledge" && <KnowledgeTab />}

          {activeTab === "settings" && (
            <SettingsBackupTab
              draft={draft}
              cmsVersion={cms.version}
              onUpdateDraft={setDraft}
              onSaveDraft={async (summary) => {
                await saveDraft(summary);
              }}
              onRestored={(restoredCms, msg) => {
                setCms(restoredCms);
                setDraft(restoredCms.draft);
                setNotice(msg);
                void refreshCms();
              }}
              saving={saving}
            />
          )}
        </main>
      </div>

      <PreviewModal
        open={previewOpen}
        draft={draft}
        publishing={publishing}
        onPublish={() => void publishLive()}
        onClose={() => setPreviewOpen(false)}
      />

      <ConfirmDialog
        open={discardDialogOpen}
        title="Discard Draft Changes"
        description="Revert your draft back to the currently published portfolio? Any unpublished edits will be lost."
        confirmLabel="Discard Draft"
        busy={saving}
        onConfirm={() => void discardDraft()}
        onCancel={() => setDiscardDialogOpen(false)}
      />
    </div>
  );
}
