"use client";

import type { StorageDiagnostics } from "@/lib/cms-store";
import type { CmsDocument } from "@/lib/portfolio-schema";
import type { AdminTab, MessageStats } from "./types";

type OverviewTabProps = {
  cms: CmsDocument;
  storage: StorageDiagnostics;
  messageStats: MessageStats;
  hasUnpublishedChanges: boolean;
  onNavigate: (tab: AdminTab) => void;
  onOpenPreview: () => void;
  onPublish: () => void;
  publishing: boolean;
};

export default function OverviewTab({
  cms,
  storage,
  messageStats,
  hasUnpublishedChanges,
  onNavigate,
  onOpenPreview,
  onPublish,
  publishing,
}: OverviewTabProps) {
  const draft = cms.draft;
  const publishedProjects = draft.projects.filter(
    (p) => p.status !== "draft" && p.visible !== false,
  ).length;
  const draftProjects = draft.projects.length - publishedProjects;
  const visibleSkills = (draft.skillItems ?? []).filter((s) => s.visible !== false).length;
  const credentialsCount =
    (draft.certifications?.length ?? 0) + (draft.achievements?.length ?? 0);

  const stats = [
    {
      label: "Projects",
      value: `${publishedProjects} Live`,
      sub: draftProjects > 0 ? `${draftProjects} draft/hidden` : "All visible",
      tab: "projects" as AdminTab,
    },
    {
      label: "Experience",
      value: String(draft.experience.length),
      sub: `${draft.experience.filter((e) => e.current).length} current role(s)`,
      tab: "experience" as AdminTab,
    },
    {
      label: "Skills",
      value: String(visibleSkills),
      sub: `${draft.educationItems?.length ?? 1} education record(s)`,
      tab: "skills" as AdminTab,
    },
    {
      label: "Credentials",
      value: String(credentialsCount),
      sub: `${draft.certifications?.length ?? 0} certs · ${draft.achievements?.length ?? 0} awards`,
      tab: "credentials" as AdminTab,
    },
    {
      label: "Inbox Messages",
      value: String(messageStats.total),
      sub: `${messageStats.unreadCount} unread`,
      tab: "messages" as AdminTab,
    },
    {
      label: "CMS Revision",
      value: `v${cms.version}`,
      sub: cms.publishedAt
        ? `Published ${new Date(cms.publishedAt).toLocaleDateString()}`
        : "Not published yet",
      tab: "settings" as AdminTab,
    },
  ];

  return (
    <div className="space-y-6">
      {storage.warning && (
        <div className="border border-amber-400/40 bg-amber-500/10 p-4 text-sm text-amber-100">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
            Storage Notice ({storage.backend})
          </p>
          <p className="mt-1 text-white/80">{storage.warning}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.tab)}
            className="border border-white/15 bg-[#09090c] p-5 text-left transition hover:border-white/40 hover:bg-white/[0.04]"
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/45">
              {item.label}
            </p>
            <p className="mt-2 text-2xl font-black tracking-tight text-white">{item.value}</p>
            <p className="mt-1 text-xs text-white/60">{item.sub}</p>
          </button>
        ))}
      </div>

      <section className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="border border-white/15 bg-[#09090c] p-5">
          <h2 className="text-sm font-bold uppercase tracking-widest text-white">
            Publishing & Quick Actions
          </h2>
          <p className="mt-2 text-sm text-white/65">
            {hasUnpublishedChanges
              ? "Your draft differs from the live published portfolio. Preview your draft or publish changes when ready."
              : "Live site is up to date with your latest saved draft."}
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenPreview}
              className="border border-white/25 px-4 py-2.5 text-xs font-mono uppercase tracking-wider text-white transition hover:bg-white hover:text-black"
            >
              Preview Draft
            </button>
            <button
              type="button"
              onClick={onPublish}
              disabled={publishing || !hasUnpublishedChanges}
              className="border border-emerald-400/60 bg-emerald-500/20 px-4 py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-emerald-100 transition hover:bg-emerald-500 hover:text-black disabled:opacity-40"
            >
              {publishing ? "Publishing..." : "Publish Live"}
            </button>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="border border-white/20 px-4 py-2.5 text-xs font-mono uppercase tracking-wider text-white/80 transition hover:border-white hover:text-white"
            >
              Open Live Site ↗
            </a>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs">
            <div>
              <dt className="font-mono uppercase text-white/40">Persistence</dt>
              <dd className="mt-1 text-white/85">{storage.backend}</dd>
            </div>
            <div>
              <dt className="font-mono uppercase text-white/40">Last Updated</dt>
              <dd className="mt-1 text-white/85">
                {new Date(cms.updatedAt).toLocaleString()}
              </dd>
            </div>
          </dl>
        </div>

        <div className="border border-white/15 bg-[#09090c] p-5">
          <h2 className="text-sm font-bold uppercase tracking-widest text-white">
            Recent Admin Activity
          </h2>
          {cms.activityLog.length === 0 ? (
            <p className="mt-4 text-sm text-white/50">No activity recorded yet.</p>
          ) : (
            <ul className="mt-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {cms.activityLog.slice(0, 20).map((entry) => (
                <li
                  key={entry.id}
                  className="border border-white/10 bg-black/40 px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                      {entry.action}
                    </span>
                    <span className="font-mono text-[10px] text-white/40">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-white/75">{entry.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
