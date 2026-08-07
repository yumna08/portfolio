"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import DeparturesBoard from "./DeparturesBoard";
import TicketStub from "./TicketStub";
import InkStamp from "./InkStamp";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketProjectsProps = {
  profile: PortfolioProfile;
};

export default function TicketProjects({ profile }: TicketProjectsProps) {
  const { t } = useLanguage();
  
  const translatedProjects = useMemo(() => [
    {
      id: "helpdesk",
      title: "Help Desk",
      description: t("projects.helpdeskDesc"),
      tags: ["Full-Stack", "Support", "Next.js"],
      githubUrl: "https://github.com/yumna08/helpDesk",
      liveUrl: "https://help-desk-wheat-chi.vercel.app/login?from=%2F",
      imageUrl: "/helpdesk.png",
    },
    {
      id: "ava",
      title: "AVA Luxury",
      description: t("projects.avaDesc"),
      tags: ["Frontend", "UI/UX", "Next.js"],
      githubUrl: "https://github.com/yumna08/ava-luxury",
      liveUrl: "https://ava-luxury-website.vercel.app/",
      imageUrl: "/AVA.png",
    },
    {
      id: "bms",
      title: "BMS Full Project",
      description: t("projects.bmsDesc"),
      tags: ["Node.js", "Express", "PostgreSQL", "REST API"],
      githubUrl: "https://github.com/yumna08/bms-bootcamp-management",
      liveUrl: "https://bootcamp-management-frontend.vercel.app/",
      imageUrl: "/BMSpp.png",
    },
    {
      id: "ecommerce",
      title: "E-Commerce Platform",
      description: t("projects.ecomDesc"),
      tags: ["React", "Next.js", "Tailwind CSS", "Node.js"],
      githubUrl: "https://github.com/yumna08/Ecommercethis",
      liveUrl: "https://ecommerce-9nadv2qeo-siham-s-projects-145c507d.vercel.app/",
      imageUrl: "/Ecommerce_final.png",
    },
    {
      id: "mastewal",
      title: "Mastewal (RAG AI App)",
      description: t("projects.mastewalDesc"),
      tags: ["Python", "LangChain", "FastAPI", "React", "Vector DB"],
      githubUrl: "https://github.com/yumna08/mastewal",
      liveUrl: "https://mastewal-one.vercel.app/login",
      imageUrl: "/mastewal.png",
    },
    {
      id: "movienight",
      title: "MovieNight",
      description: t("projects.movieDesc"),
      tags: ["React Native", "TypeScript", "TMDB API"],
      githubUrl: "https://github.com/yumna08/MovieNight",
      liveUrl: "https://movienight-siham.vercel.app",
      imageUrl: "/movie.png",
    },
    {
      id: "tsinat",
      title: "Tsinat Platform",
      description: t("projects.tsinatDesc"),
      tags: ["React", "Node.js", "MongoDB", "Tailwind CSS"],
      githubUrl: "https://github.com/yumna08/tsinat-platform",
      liveUrl: "https://tsinat.netlify.app/",
      imageUrl: "/tsinat.png",
    },
  ], [t]);

  const [activeId, setActiveId] = useState<string | null>(translatedProjects[0]?.id ?? null);
  const [openId, setOpenId] = useState<string | null>(null);

  const activeProject = useMemo(
    () => translatedProjects.find((p) => p.id === activeId) ?? translatedProjects[0],
    [translatedProjects, activeId],
  );

  function stampFor(project: typeof translatedProjects[number]) {
    if (project.liveUrl) return t("ticket.statusAvailable");
    if (project.githubUrl) return t("ticket.statusShipped");
    return t("ticket.statusArchive");
  }

  return (
    <section id="projects" className="ticket-section">
      <div className="ticket-section__inner">
        <header className="ticket-section__header">
          <p className="font-mono">03 · {t("ticket.departures")}</p>
          <h2>{t("ticket.projectBoard")}</h2>
        </header>

        <div className="ticket-projects">
          <DeparturesBoard
            projects={translatedProjects}
            activeId={activeProject?.id ?? null}
            onSelect={(id) => {
              setActiveId(id);
              setOpenId(null);
            }}
          />

          <div className="ticket-projects__stubs">
            {translatedProjects.map((project, index) => {
              const isHighlighted = project.id === activeProject?.id;
              const isOpen = openId === project.id;
              const liveLink = project.liveUrl || "#";
              const codeLink = project.githubUrl || "https://github.com/yumna08";

              return (
                <div
                  key={project.id}
                  className={`ticket-projects__slot ${isHighlighted ? "is-highlighted" : ""}`}
                >
                  <TicketStub
                    stubLabel={t("ticket.stub")}
                    serial={`#${String(index + 1).padStart(2, "0")}`}
                    open={isOpen}
                    onOpenChange={(next) => {
                      setOpenId(next ? project.id : null);
                      setActiveId(project.id);
                    }}
                    details={
                      <div className="ticket-project-details">
                        {project.imageUrl ? (
                          <div className="ticket-project-details__image">
                            <Image
                              src={project.imageUrl}
                              alt={project.title}
                              width={1280}
                              height={720}
                              unoptimized
                              className="h-auto w-full object-cover object-top"
                            />
                          </div>
                        ) : null}
                        <p>{project.description}</p>
                        <div className="ticket-project-details__tags">
                          {project.tags.map((tag) => (
                            <span key={tag}>{tag}</span>
                          ))}
                        </div>
                        <div className="ticket-project-details__links">
                          <a
                            href={liveLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ticket-btn"
                          >
                            <span>⚡ {t("ticket.liveDemo")}</span>
                          </a>
                          <a
                            href={codeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ticket-btn"
                          >
                            <span>💻 {t("projects.sourceCode")} (GitHub)</span>
                          </a>
                        </div>
                      </div>
                    }
                  >
                    <div className="ticket-project-card">
                      <div className="ticket-project-card__top">
                        <span className="font-mono">
                          #{String(index + 1).padStart(2, "0")}
                        </span>
                        <InkStamp label={stampFor(project)} />
                      </div>
                      <h3>{project.title}</h3>
                      <p className="ticket-project-card__excerpt">{project.description}</p>
                      
                      {/* Direct Card Action Buttons */}
                      <div className="ticket-project-card__buttons my-3 flex flex-wrap items-center gap-2">
                        <a
                          href={liveLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="ticket-btn-sm text-xs font-mono font-semibold px-2.5 py-1 border border-[var(--ticket-ink)] bg-[var(--ticket-paper)] hover:bg-[var(--ticket-ink)] hover:text-[var(--ticket-paper)] transition rounded-sm inline-flex items-center gap-1"
                        >
                          ⚡ {t("ticket.liveDemo")}
                        </a>
                        <a
                          href={codeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="ticket-btn-sm text-xs font-mono font-semibold px-2.5 py-1 border border-[var(--ticket-line)] bg-[color-mix(in_srgb,var(--ticket-bg)_60%,transparent)] hover:bg-[var(--ticket-ink)] hover:text-[var(--ticket-paper)] transition rounded-sm inline-flex items-center gap-1"
                        >
                          💻 {t("projects.sourceCode")}
                        </a>
                      </div>

                      <p className="ticket-project-card__hint font-mono">
                        {isOpen ? t("ticket.tearClosed") : t("ticket.tearOpen")}
                      </p>
                    </div>
                  </TicketStub>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
