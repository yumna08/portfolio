"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import FadeInSection from "./FadeInSection";
import { useLanguage } from "@/contexts/LanguageContext";

type ProjectsProps = {
  profile: PortfolioProfile;
};

export default function Projects({ profile }: ProjectsProps) {
  const { t } = useLanguage();
  const projects = profile.projects;
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"bento" | "list">("bento");

  const getProjectDesc = (id: string, fallback: string) => {
    switch (id) {
      case "helpdesk":
        return t("projects.helpdeskDesc");
      case "ava":
        return t("projects.avaDesc");
      case "bms":
        return t("projects.bmsDesc");
      case "ecommerce":
        return t("projects.ecomDesc");
      case "mastewal":
        return t("projects.mastewalDesc");
      case "movienight":
        return t("projects.movieDesc");
      case "mental-health":
        return t("projects.tsinatDesc");
      default:
        return fallback;
    }
  };

  const selectedProject = useMemo(
    () => (selectedIndex === null ? null : projects[selectedIndex]),
    [projects, selectedIndex],
  );

  const closePanel = () => setSelectedIndex(null);

  const selectByOffset = (offset: number) => {
    if (selectedIndex === null) return;
    setSelectedIndex((selectedIndex + offset + projects.length) % projects.length);
  };

  useEffect(() => {
    if (selectedIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePanel();
      if (e.key === "ArrowRight") selectByOffset(1);
      if (e.key === "ArrowLeft") selectByOffset(-1);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [selectedIndex]);

  return (
    <section id="projects" className="relative overflow-hidden border-t border-white/10 bg-black py-24">
      {/* Background Accent Grids */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:24px_24px]" />
      
      <div className="pointer-events-none absolute inset-0 z-0">
        <motion.div
          className="absolute left-1/4 top-10 h-[400px] w-[400px] rounded-full bg-white/[0.03] blur-[120px]"
          animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      <div className="container relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        <FadeInSection>
          <div className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between border-b border-white/10 pb-8">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="h-2 w-2 rounded-full bg-white" />
                <p className="font-mono text-xs uppercase tracking-[0.3em] text-white/60">
                  Selected Works
                </p>
              </div>
              <h2 className="text-4xl font-black uppercase tracking-[0.12em] text-white md:text-5xl">
                {t("projects.title")}
              </h2>
            </div>

            {/* View Mode Switcher */}
            <div className="flex items-center gap-2 border border-white/15 bg-white/5 p-1 rounded-sm font-mono text-xs">
              <button
                type="button"
                onClick={() => setViewMode("bento")}
                className={`px-3 py-1.5 uppercase transition ${
                  viewMode === "bento"
                    ? "bg-white text-black font-bold shadow"
                    : "text-white/60 hover:text-white"
                }`}
              >
                ⊞ Bento Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`px-3 py-1.5 uppercase transition ${
                  viewMode === "list"
                    ? "bg-white text-black font-bold shadow"
                    : "text-white/60 hover:text-white"
                }`}
              >
                ≡ List View
              </button>
            </div>
          </div>
        </FadeInSection>

        {/* Bento Layout Mode */}
        {viewMode === "bento" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project, index) => {
              const isFeatured = index === 0; // First item is featured Bento card
              const translatedDesc = getProjectDesc(project.id, project.description);

              return (
                <motion.article
                  key={project.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.45, delay: index * 0.06 }}
                  className={`group relative flex flex-col justify-between overflow-hidden border border-white/10 bg-[#0a0a0a] transition-all duration-500 hover:border-white/40 hover:shadow-[0_0_35px_rgba(255,255,255,0.09)] ${
                    isFeatured ? "md:col-span-2 lg:col-span-2 bg-gradient-to-br from-[#121212] via-[#0a0a0a] to-black" : ""
                  }`}
                >
                  {/* Card Header Strip */}
                  <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 font-mono text-xs text-white/50 bg-white/[0.02]">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white tracking-widest">
                        #{String(index + 1).padStart(2, "0")}
                      </span>
                      {isFeatured && (
                        <span className="border border-white/30 bg-white/10 px-2 py-0.5 text-[9px] uppercase tracking-widest text-white">
                          FEATURED SPOTLIGHT
                        </span>
                      )}
                    </div>
                    <span className="truncate max-w-[140px] uppercase text-[10px] tracking-wider text-white/40 font-mono">
                      {project.tags[0] || "System"}
                    </span>
                  </div>

                  {/* Card Image Banner */}
                  <div
                    onClick={() => setSelectedIndex(index)}
                    className={`relative w-full cursor-pointer overflow-hidden bg-black ${
                      isFeatured ? "h-64 md:h-72" : "h-48"
                    }`}
                  >
                    {project.imageUrl ? (
                      <Image
                        src={project.imageUrl}
                        alt={project.title}
                        fill
                        unoptimized
                        className="object-cover object-top transition-transform duration-700 group-hover:scale-105 group-hover:brightness-110"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-xs text-white/30">
                        IMAGE PREVIEW
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-transparent to-transparent opacity-85" />

                    {/* Quick View Hover Badge */}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 backdrop-blur-[2px] transition-opacity duration-300 group-hover:opacity-100">
                      <span className="border border-white bg-black px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-widest text-white transition hover:bg-white hover:text-black">
                        {t("projects.viewProject")}
                      </span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <h3
                        onClick={() => setSelectedIndex(index)}
                        className={`cursor-pointer font-bold uppercase tracking-wide text-white transition hover:text-white/80 ${
                          isFeatured ? "text-2xl md:text-3xl" : "text-xl"
                        }`}
                      >
                        {project.title}
                      </h3>
                      <p className={`mt-3 leading-relaxed text-gray-300 font-sans ${isFeatured ? "text-sm line-clamp-3" : "text-xs line-clamp-3"}`}>
                        {translatedDesc}
                      </p>
                    </div>

                    {/* Tech Tags */}
                    <div className="mt-5 flex flex-wrap gap-1.5 pt-2">
                      {project.tags.map((tag) => (
                        <span
                          key={tag}
                          className="border border-white/15 bg-white/[0.04] px-2.5 py-1 font-mono text-[9px] uppercase tracking-wider text-white/70"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    {/* Actions */}
                    <div className="mt-6 flex items-center gap-2 border-t border-white/10 pt-4">
                      {project.liveUrl && (
                        <a
                          href={project.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 text-center border border-white/25 bg-white/5 py-2 font-mono text-[11px] uppercase tracking-widest text-white transition hover:bg-white hover:text-black font-semibold"
                        >
                          {t("projects.liveDemo")} ↗
                        </a>
                      )}

                      {project.githubUrl && (
                        <a
                          href={project.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 text-center border border-white/20 bg-white/5 py-2 font-mono text-[11px] uppercase tracking-widest text-white/80 transition hover:bg-white hover:text-black"
                        >
                          {t("projects.sourceCode")}
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedIndex(index)}
                        className="border border-white/20 px-3.5 py-2 font-mono text-[11px] uppercase tracking-widest text-white/60 transition hover:bg-white/15 hover:text-white"
                        title="View Full Case Study"
                      >
                        ℹ
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        ) : (
          /* List View Mode */
          <div className="space-y-4">
            {projects.map((project, index) => {
              const translatedDesc = getProjectDesc(project.id, project.description);
              return (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04 }}
                  onClick={() => setSelectedIndex(index)}
                  className="group flex flex-col md:flex-row md:items-center justify-between gap-4 border border-white/10 bg-[#090909] p-5 cursor-pointer transition-all duration-300 hover:border-white/40 hover:bg-[#111]"
                >
                  <div className="flex items-center gap-4 flex-1">
                    <span className="font-mono text-sm text-white/40 tracking-widest">
                      #{String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h3 className="text-lg font-bold text-white uppercase tracking-wider group-hover:text-white/80">
                        {project.title}
                      </h3>
                      <p className="text-xs text-gray-400 line-clamp-1 mt-1 font-sans">
                        {translatedDesc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="hidden sm:flex flex-wrap gap-1.5">
                      {project.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="border border-white/10 px-2 py-0.5 font-mono text-[9px] uppercase text-white/50">
                          {tag}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      className="border border-white/20 px-4 py-1.5 font-mono text-xs uppercase tracking-widest text-white group-hover:bg-white group-hover:text-black transition"
                    >
                      Inspect →
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Case Study Detail Modal */}
      <AnimatePresence>
        {selectedProject && selectedIndex !== null && (
          <>
            <motion.button
              type="button"
              aria-label="Close case study panel"
              className="fixed inset-0 z-40 bg-black/85 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closePanel}
            />

            <motion.aside
              className="fixed right-0 rtl:right-auto rtl:left-0 top-0 z-50 h-screen w-full max-w-2xl overflow-y-auto border-l rtl:border-r border-white/15 bg-[#080808] p-6 md:p-10 shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
            >
              <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
                <span className="font-mono text-xs uppercase tracking-[0.3em] text-white/50">
                  Case Study · #{String(selectedIndex + 1).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={closePanel}
                  className="grid h-9 w-9 place-items-center border border-white/20 font-mono text-white/70 transition hover:bg-white hover:text-black"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>

              <h3 className="text-3xl font-black uppercase tracking-wider text-white md:text-4xl">
                {selectedProject.title}
              </h3>

              <div className="mt-4 flex flex-wrap gap-2">
                {selectedProject.tags.map((tag) => (
                  <span
                    key={tag}
                    className="border border-white/20 bg-white/5 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-white/80"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {selectedProject.imageUrl && (
                <div className="relative mt-6 aspect-[16/10] w-full overflow-hidden border border-white/15 rounded bg-black">
                  <Image
                    src={selectedProject.imageUrl}
                    alt={selectedProject.title}
                    fill
                    unoptimized
                    className="object-cover object-top"
                  />
                </div>
              )}

              <div className="mt-6 border-t border-white/10 pt-6">
                <h4 className="font-mono text-xs uppercase tracking-widest text-white/50 mb-2">
                  {"// Overview & Key Architecture"}
                </h4>
                <p className="text-base leading-relaxed text-gray-300">
                  {getProjectDesc(selectedProject.id, selectedProject.description)}
                </p>
              </div>

              {/* Action buttons */}
              <div className="mt-8 flex flex-wrap gap-3 border-t border-white/10 pt-6">
                {selectedProject.liveUrl && (
                  <a
                    href={selectedProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 text-center border border-white bg-white px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.2em] text-black transition hover:bg-transparent hover:text-white"
                  >
                    {t("projects.liveDemo")} ↗
                  </a>
                )}
                {selectedProject.githubUrl && (
                  <a
                    href={selectedProject.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 text-center border border-white/30 bg-white/5 px-5 py-3 font-mono text-xs uppercase tracking-[0.2em] text-white transition hover:bg-white hover:text-black"
                  >
                    {t("projects.sourceCode")}
                  </a>
                )}
              </div>

              {/* Navigation Controls */}
              <div className="mt-8 grid grid-cols-2 gap-3 border-t border-white/10 pt-6">
                <button
                  type="button"
                  onClick={() => selectByOffset(-1)}
                  className="border border-white/20 px-4 py-3 font-mono text-xs uppercase tracking-[0.2em] text-white/80 transition hover:bg-white hover:text-black"
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  onClick={() => selectByOffset(1)}
                  className="border border-white/20 px-4 py-3 font-mono text-xs uppercase tracking-[0.2em] text-white/80 transition hover:bg-white hover:text-black"
                >
                  Next →
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </section>
  );
}
