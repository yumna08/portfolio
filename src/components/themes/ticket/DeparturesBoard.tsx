"use client";

import { useLanguage } from "@/contexts/LanguageContext";

type DeparturesBoardProps = {
  projects: {
    id: string;
    title: string;
    githubUrl?: string;
    liveUrl?: string;
  }[];
  activeId: string | null;
  onSelect: (id: string) => void;
};

export default function DeparturesBoard({
  projects,
  activeId,
  onSelect,
}: DeparturesBoardProps) {
  const { t } = useLanguage();

  function statusFor(project: { liveUrl?: string; githubUrl?: string }) {
    if (project.liveUrl) return t("ticket.statusLive");
    if (project.githubUrl) return t("ticket.statusRepo");
    return t("ticket.statusHold");
  }

  return (
    <div className="departures-board" role="list" aria-label="Project departures">
      <div className="departures-board__header" aria-hidden="true">
        <span>FLT</span>
        <span>{t("departures.destination")}</span>
        <span>{t("departures.status")}</span>
      </div>
      {projects.map((project, index) => {
        const status = statusFor(project);
        const isActive = activeId === project.id;
        return (
          <button
            key={project.id}
            type="button"
            role="listitem"
            className={`departures-board__row ${isActive ? "is-active" : ""}`}
            onClick={() => onSelect(project.id)}
          >
            <span className="departures-board__flt font-mono">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="departures-board__title">{project.title}</span>
            <span className={`departures-board__status status-live`}>
              {status}
            </span>
          </button>
        );
      })}
    </div>
  );
}
