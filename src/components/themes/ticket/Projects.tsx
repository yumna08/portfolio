"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Language } from "@/contexts/LanguageContext";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import { getLocalizedProjectDescription } from "@/lib/portfolio-display";
import InkStamp from "./InkStamp";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketProjectsProps = {
  profile: PortfolioProfile;
};

type ExhibitMicroCopy = {
  exhibit: string;
  prev: string;
  next: string;
  category: string;
  stack: string;
  indexLabel: string;
  noPreview: string;
};

const EXHIBIT_COPY: Record<Language, ExhibitMicroCopy> = {
  en: {
    exhibit: "EXHIBIT",
    prev: "Prev",
    next: "Next",
    category: "Category",
    stack: "Technologies",
    indexLabel: "Exhibition Index",
    noPreview: "ARCHIVAL SPECIFICATION // NO PREVIEW",
  },
  es: {
    exhibit: "EXHIBICIÓN",
    prev: "Anterior",
    next: "Siguiente",
    category: "Categoría",
    stack: "Tecnologías",
    indexLabel: "Índice de Exhibición",
    noPreview: "ESPECIFICACIÓN DE ARCHIVO // SIN VISTA PREVIA",
  },
  zh: {
    exhibit: "展品",
    prev: "上一个",
    next: "下一个",
    category: "类别",
    stack: "技术栈",
    indexLabel: "展览索引",
    noPreview: "档案规格 // 暂无预览",
  },
  fr: {
    exhibit: "EXPOSITION",
    prev: "Précédent",
    next: "Suivant",
    category: "Catégorie",
    stack: "Technologies",
    indexLabel: "Index d'Exposition",
    noPreview: "FICHE D'ARCHIVE // SANS APERÇU",
  },
  de: {
    exhibit: "EXPONAT",
    prev: "Zurück",
    next: "Weiter",
    category: "Kategorie",
    stack: "Technologien",
    indexLabel: "Ausstellungsindex",
    noPreview: "ARCHIVSPEZIFIKATION // KEINE VORSCHAU",
  },
  ar: {
    exhibit: "معروض",
    prev: "السابق",
    next: "التالي",
    category: "الفئة",
    stack: "التقنيات",
    indexLabel: "فهرس المعرض",
    noPreview: "مواصفات أرشيفية // لا توجد معاينة",
  },
};

export default function TicketProjects({ profile }: TicketProjectsProps) {
  const { t, language } = useLanguage();
  const copy = EXHIBIT_COPY[language] ?? EXHIBIT_COPY.en;
  const reducedMotion = useReducedMotion();

  const projects = useMemo(
    () =>
      profile.projects
        .filter((p) => p.visible !== false)
        .map((p) => ({
          ...p,
          description: getLocalizedProjectDescription(p.id, language, p.description, t),
        })),
    [profile.projects, language, t],
  );

  const [activeIndex, setActiveIndex] = useState(0);

  const safeIndex = Math.min(activeIndex, Math.max(0, projects.length - 1));
  const activeProject = projects[safeIndex];

  if (projects.length === 0 || !activeProject) {
    return null;
  }

  const selectIndex = (nextIdx: number) => {
    const wrapped = (nextIdx + projects.length) % projects.length;
    setActiveIndex(wrapped);
  };

  const handleStageKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      selectIndex(safeIndex + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      selectIndex(safeIndex - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      selectIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      selectIndex(projects.length - 1);
    }
  };

  function stampFor(project: (typeof projects)[number]) {
    if (project.liveUrl) return t("ticket.statusAvailable");
    if (project.githubUrl) return t("ticket.statusShipped");
    return t("ticket.statusArchive");
  }

  function statusFor(project: (typeof projects)[number]) {
    if (project.liveUrl) return { label: t("ticket.statusLive"), cls: "status-live" };
    if (project.githubUrl) return { label: t("ticket.statusRepo"), cls: "status-repo" };
    return { label: t("ticket.statusHold"), cls: "status-hold" };
  }

  const activeNum = String(safeIndex + 1).padStart(2, "0");
  const totalNum = String(projects.length).padStart(2, "0");
  const activeStatus = statusFor(activeProject);

  return (
    <section id="projects" className="ticket-section">
      <div className="ticket-section__inner">
        <header className="ticket-section__header ticket-exhibit__section-head">
          <div>
            <p className="font-mono">03 · {t("ticket.departures")}</p>
            <h2>{t("ticket.projectBoard")}</h2>
          </div>
          <div className="ticket-exhibit__counter font-mono" aria-live="polite">
            <span>{copy.exhibit}</span>
            <strong>
              {activeNum} / {totalNum}
            </strong>
          </div>
        </header>

        <div
          className="ticket-exhibit"
          role="region"
          aria-label={t("ticket.projectBoard")}
          onKeyDown={handleStageKeyDown}
        >
          {/* Top Technical Registration & Controls Bar */}
          <div className="ticket-exhibit__topbar">
            <div className="ticket-exhibit__meta-group font-mono">
              <span className="ticket-exhibit__serial">
                #{activeNum}
                {activeProject.category ? ` // ${activeProject.category}` : ""}
              </span>
              <span className={`departures-board__status ${activeStatus.cls}`}>
                {activeStatus.label}
              </span>
            </div>

            <div className="ticket-exhibit__controls">
              {/* Numbered Project Selector */}
              <div
                className="ticket-exhibit__numbers"
                role="tablist"
                aria-label={copy.indexLabel}
              >
                {projects.map((project, idx) => {
                  const isCurrent = idx === safeIndex;
                  return (
                    <button
                      key={project.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`${String(idx + 1).padStart(2, "0")} ${project.title}`}
                      onClick={() => selectIndex(idx)}
                      className={`ticket-exhibit__num-btn font-mono ${
                        isCurrent ? "is-active" : ""
                      }`}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>

              {/* Prev / Next Navigation */}
              <div className="ticket-exhibit__arrows">
                <button
                  type="button"
                  onClick={() => selectIndex(safeIndex - 1)}
                  className="ticket-exhibit__arrow-btn font-mono"
                  aria-label={`${copy.prev} project`}
                >
                  ← {copy.prev}
                </button>
                <button
                  type="button"
                  onClick={() => selectIndex(safeIndex + 1)}
                  className="ticket-exhibit__arrow-btn font-mono"
                  aria-label={`${copy.next} project`}
                >
                  {copy.next} →
                </button>
              </div>
            </div>
          </div>

          {/* Main Exhibition Stage */}
          <AnimatePresence mode="wait">
            <motion.article
              key={activeProject.id}
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="ticket-exhibit__stage"
            >
              {/* Large Prominent Preview Area */}
              <div className="ticket-exhibit__preview-col">
                <div className="ticket-exhibit__grid-frame">
                  <span className="ticket-exhibit__reg ticket-exhibit__reg--tl" aria-hidden="true">+</span>
                  <span className="ticket-exhibit__reg ticket-exhibit__reg--tr" aria-hidden="true">+</span>
                  <span className="ticket-exhibit__reg ticket-exhibit__reg--bl" aria-hidden="true">+</span>
                  <span className="ticket-exhibit__reg ticket-exhibit__reg--br" aria-hidden="true">+</span>

                  <div className="ticket-exhibit__image-box">
                    {activeProject.imageUrl ? (
                      <Image
                        src={activeProject.imageUrl}
                        alt={activeProject.title}
                        width={1280}
                        height={800}
                        unoptimized
                        className="ticket-exhibit__img"
                      />
                    ) : (
                      <div className="ticket-exhibit__no-preview font-mono">
                        <span>{copy.noPreview}</span>
                        <strong>{activeProject.title}</strong>
                      </div>
                    )}
                  </div>

                  <div className="ticket-exhibit__plate-foot font-mono">
                    <span>
                      {`PLATE ${activeNum} // ${activeProject.title.toUpperCase()}`}
                    </span>
                    <InkStamp label={stampFor(activeProject)} />
                  </div>
                </div>
              </div>

              {/* Editorial Project Details Dossier */}
              <div className="ticket-exhibit__dossier">
                <div className="ticket-exhibit__dossier-top">
                  <span className="ticket-exhibit__big-num font-mono" aria-hidden="true">
                    {activeNum}
                  </span>
                  {activeProject.category && (
                    <span className="ticket-exhibit__cat-pill font-mono">
                      {copy.category}: {activeProject.category}
                    </span>
                  )}
                </div>

                <h3 className="ticket-exhibit__title">{activeProject.title}</h3>
                <p className="ticket-exhibit__desc">{activeProject.description}</p>

                <div className="ticket-exhibit__tech-block">
                  <span className="ticket-exhibit__tech-label font-mono">
                    {copy.stack}
                  </span>
                  <div className="ticket-project-details__tags">
                    {activeProject.tags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>

                {(activeProject.liveUrl || activeProject.githubUrl) && (
                  <div className="ticket-project-details__links">
                    {activeProject.liveUrl && (
                      <a
                        href={activeProject.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ticket-btn"
                      >
                        <span>⚡ {t("ticket.liveDemo")}</span>
                      </a>
                    )}
                    {activeProject.githubUrl && (
                      <a
                        href={activeProject.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ticket-btn"
                      >
                        <span>💻 {t("projects.sourceCode")} (GitHub)</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </motion.article>
          </AnimatePresence>

          {/* Horizontal Project Index Near the Bottom */}
          <div className="ticket-exhibit__index-wrap">
            <div className="ticket-exhibit__tear-line" aria-hidden="true">
              <span className="ticket-exhibit__notch ticket-exhibit__notch--left" />
              <span className="ticket-exhibit__notch ticket-exhibit__notch--right" />
            </div>

            <div className="ticket-exhibit__index-header font-mono">
              <span>{copy.indexLabel}</span>
              <span>
                {activeNum} / {totalNum}
              </span>
            </div>

            <div
              className="ticket-exhibit__index"
              role="list"
              aria-label={copy.indexLabel}
            >
              {projects.map((project, idx) => {
                const isSelected = idx === safeIndex;
                const status = statusFor(project);
                return (
                  <button
                    key={project.id}
                    type="button"
                    role="listitem"
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => selectIndex(idx)}
                    className={`ticket-exhibit__index-item ${
                      isSelected ? "is-active" : ""
                    }`}
                  >
                    <div className="ticket-exhibit__index-top font-mono">
                      <span>{String(idx + 1).padStart(2, "0")}</span>
                      <span className={`departures-board__status ${status.cls}`}>
                        {status.label}
                      </span>
                    </div>
                    <strong className="ticket-exhibit__index-title">
                      {project.title}
                    </strong>
                    {project.category && (
                      <span className="ticket-exhibit__index-cat font-mono">
                        {project.category}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
