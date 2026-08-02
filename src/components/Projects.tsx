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
      case "login":
        return t("projects.redDesc");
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
      <div className="pointer-events-none absolute inset-0 z-0">
        <motion.div
          className="absolute -left-24 top-8 h-80 w-80 rounded-full bg-white/10 blur-3xl"
          animate={{ x: [0, 40, 0], y: [0, 20, 0], opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -right-24 bottom-8 h-80 w-80 rounded-full bg-white/10 blur-3xl"
          animate={{ x: [0, -35, 0], y: [0, -24, 0], opacity: [0.28, 0.48, 0.28] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      <div className="container relative z-10 mx-auto max-w-6xl px-4">
        <FadeInSection>
          <div className="mb-10 flex flex-col gap-6 md:mb-12 md:flex-row md:items-end md:justify-between">
            <h2 className="flex items-center gap-4 text-4xl font-black uppercase tracking-[0.2em] text-white md:text-5xl">
              {t("projects.title")}
              <span className="h-px flex-1 bg-white/20" />
            </h2>
          </div>
        </FadeInSection>

        <FadeInSection delay={0.1}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 py-4">
            {projects.map((project, index) => {
              const translatedDesc = getProjectDesc(project.id, project.description);
              return (
                <motion.article
                  key={project.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ delay: index * 0.04, duration: 0.45 }}
                  className="group relative overflow-hidden border border-white/10 bg-[#070707] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-white/30 w-full flex flex-col justify-between"
                >
                  {project.imageUrl ? (
                    <div className="relative w-full h-48 mb-4 overflow-hidden rounded-md">
                      <Image
                        src={project.imageUrl}
                        alt={project.title}
                        fill
                        unoptimized
                        className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div className="w-full h-48 bg-gray-900 rounded-md mb-4 flex items-center justify-center text-white/40 font-mono text-xs">
                      No Image
                    </div>
                  )}

                  <div className="flex flex-col flex-1 justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-white mb-2">{project.title}</h3>
                      <p className="text-sm text-gray-300 mb-4 line-clamp-2 leading-relaxed">{translatedDesc}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-auto pt-2">
                      {project.githubUrl && (
                        <a
                          href={project.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center border border-white/20 px-3 py-1 text-xs uppercase text-white/80 hover:bg-white hover:text-black transition"
                        >
                          {t("projects.sourceCode")}
                        </a>
                      )}
                      {project.liveUrl && (
                        <a
                          href={project.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center border border-white/20 px-3 py-1 text-xs uppercase text-white/80 hover:bg-white hover:text-black transition"
                        >
                          {t("projects.liveDemo")}
                        </a>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </FadeInSection>
      </div>

      <AnimatePresence>
        {selectedProject && selectedIndex !== null && (
          <>
            <motion.button
              type="button"
              aria-label="Close case study panel"
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closePanel}
            />

            <motion.aside
              className="fixed right-0 rtl:right-auto rtl:left-0 top-0 z-50 h-screen w-full max-w-2xl overflow-y-auto border-l rtl:border-r border-white/10 bg-[#040404] p-6 md:p-8"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
            >
              <div className="mb-6 flex items-center justify-between">
                <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/40">Case Study</p>
                <button
                  type="button"
                  onClick={closePanel}
                  className="grid h-10 w-10 place-items-center border border-white/20 text-white/70 transition hover:bg-white hover:text-black"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>

              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.28em] text-white/35">
                {"// "}
                {selectedProject.id}
              </p>
              <h3 className="text-3xl font-black uppercase tracking-[0.12em] text-white">{selectedProject.title}</h3>
              <p className="mt-4 text-base leading-8 text-gray-300">
                {getProjectDesc(selectedProject.id, selectedProject.description)}
              </p>

              {selectedProject.imageUrl && (
                <div className="relative mt-6 aspect-[16/9] overflow-hidden border border-white/10">
                  <Image
                    src={selectedProject.imageUrl}
                    alt={selectedProject.title}
                    fill
                    unoptimized
                    className="object-cover object-top"
                  />
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-2.5">
                {selectedProject.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-white/20 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/70"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mt-8 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => selectByOffset(-1)}
                  className="border border-white/20 px-4 py-3 font-mono text-xs uppercase tracking-[0.2em] text-white/80 transition hover:bg-white hover:text-black"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => selectByOffset(1)}
                  className="border border-white/20 px-4 py-3 font-mono text-xs uppercase tracking-[0.2em] text-white/80 transition hover:bg-white hover:text-black"
                >
                  Next
                </button>
              </div>

              <div className="mt-6 flex gap-3">
                {selectedProject.githubUrl && (
                  <a
                    href={selectedProject.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center border border-white/20 px-4 py-3 font-mono text-xs uppercase tracking-[0.2em] text-white/80 transition hover:bg-white hover:text-black"
                  >
                    {t("projects.sourceCode")}
                  </a>
                )}
                {selectedProject.liveUrl && (
                  <a
                    href={selectedProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center border border-white/20 px-4 py-3 font-mono text-xs uppercase tracking-[0.2em] text-white/80 transition hover:bg-white hover:text-black"
                  >
                    {t("projects.liveDemo")}
                  </a>
                )}
              </div>

              <p className="mt-8 font-mono text-[10px] uppercase tracking-[0.28em] text-white/30">
                {String(selectedIndex + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
              </p>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </section>
  );
}
