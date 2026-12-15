"use client";

import { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import InkStamp from "./InkStamp";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketHeroProps = {
  profile: PortfolioProfile;
};

export default function TicketHero({ profile }: TicketHeroProps) {
  const { t, language } = useLanguage();
  const [isFlipped, setIsFlipped] = useState(false);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const handleFlip = () => {
    setIsFlipped((prev) => !prev);
  };

  return (
    <section id="home" className="ticket-hero">
      <div className="ticket-hero__perspective">
        <div
          className={`ticket-hero__card-inner ${isFlipped ? "is-flipped" : ""}`}
        >
          {/* FRONT SIDE OF THE BOARDING PASS */}
          <div className="ticket-hero__pass" onClick={handleFlip}>
            <div className="ticket-hero__meta">
              <span aria-hidden="true">{t("ticket.boardingPass")}</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleFlip();
                  }}
                  className="ticket-hero__flip-hint"
                  title="Click to turn ticket over"
                >
                  ↺ TAP TO FLIP
                </button>
                <span className="font-mono" aria-hidden="true">NO. SY-{new Date().getFullYear()}</span>
              </div>
            </div>

            <div className="ticket-hero__grid">
              <motion.div
                className="ticket-hero__photo"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
              >
                <Image
                  src={profile.avatarUrl || "/bestcarton.png"}
                  alt={language === "en" ? profile.name : t("hero.name")}
                  width={180}
                  height={180}
                  className="ticket-hero__avatar"
                  priority
                  unoptimized
                />
                <InkStamp label={t("ticket.open")} className="ticket-hero__stamp" />
              </motion.div>

              <motion.div
                className="ticket-hero__copy"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.08 }}
              >
                <p className="ticket-hero__eyebrow font-mono">
                  {language === "en" ? profile.role : t("hero.role")}
                </p>
                <h1 className="ticket-hero__name">
                  {language === "en" ? profile.name : t("hero.name")}
                </h1>
                <p className="ticket-hero__tagline">
                  {language === "en" ? profile.tagline : t("hero.tagline")}
                </p>

                {/* Above-the-fold Core Tech Stack */}
                <div className="ticket-hero__tech font-mono">
                  <span className="ticket-hero__tech-label font-mono">CORE TECH:</span>
                  <div className="ticket-hero__tech-pills">
                    {profile.skills.slice(0, 5).map((skill) => (
                      <span key={skill}>{skill}</span>
                    ))}
                  </div>
                </div>

                <div className="ticket-hero__fields font-mono">
                  <div>
                    <span>{t("ticket.from")}</span>
                    <strong>{language === "en" ? profile.city : t("hero.location")}</strong>
                  </div>
                  <div>
                    <span>{t("ticket.to")}</span>
                    <strong>{t("ticket.nextBuild")}</strong>
                  </div>
                </div>

                <div className="ticket-hero__actions">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      scrollTo("projects");
                    }}
                  >
                    {t("ticket.viewItinerary")}
                  </button>
                  <a
                    href={profile.cvUrl || "/SIHAM_YIMAM_CV.pdf"}
                    download="SIHAM_YIMAM_CV.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {t("ticket.collectCv")}
                  </a>
                </div>

                <div className="ticket-hero__links">
                  <a
                    href={profile.links.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    GitHub
                  </a>
                  <a
                    href={profile.links.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    LinkedIn
                  </a>
                  <a
                    href={profile.links.telegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Telegram
                  </a>
                  <a
                    href={`mailto:${profile.email}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {t("ticket.email")}
                  </a>
                </div>
              </motion.div>
            </div>

            <div className="ticket-hero__barcode">
              <span className="ticket-barcode" aria-hidden="true" />
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleFlip();
                  }}
                  className="ticket-hero__flip-hint"
                >
                  ↺ FLIP TICKET
                </button>
                <span className="font-mono" aria-hidden="true">{t("ticket.serial")} · SIHAMYIMAM-6</span>
              </div>
            </div>
          </div>

          {/* BACK SIDE OF THE BOARDING PASS */}
          <div className="ticket-hero__pass ticket-hero__pass--back" onClick={handleFlip}>
            <div className="ticket-hero__meta">
              <span aria-hidden="true">CONDITIONS OF CARRIAGE · TECHNICAL CLAUSES</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleFlip();
                  }}
                  className="ticket-hero__flip-hint"
                  title="Click to turn back to front"
                >
                  ↺ TAP TO FLIP
                </button>
                <span className="font-mono" aria-hidden="true">FORM 104-B</span>
              </div>
            </div>

            {/* Fine Print Clauses */}
            <div className="ticket-terms">
              <div className="ticket-terms__clause">
                <strong>CLAUSE 1.0 — ARTIFICIAL INTELLIGENCE &amp; RAG PIPELINES</strong>
                Holder is qualified in OpenAI, Gemini API, LangChain, LangGraph, RAG Architectures, Vector Embeddings, n8n Automations, and Autonomous AI Agents.
              </div>

              <div className="ticket-terms__clause">
                <strong>CLAUSE 2.0 — FULL-STACK &amp; BACKEND ARCHITECTURE</strong>
                Proficient in Python, FastAPI, Node.js, Express.js, RESTful API Design, JWT Authentication, RBAC Security, and Scalable Backend Systems.
              </div>

              <div className="ticket-terms__clause">
                <strong>CLAUSE 3.0 — FRONTEND INTERACTION &amp; ENGINEERING</strong>
                Mastery of React.js, Next.js (App Router), TypeScript, Tailwind CSS, HTML5/CSS3, Framer Motion, and High-Conversion UI/UX Application Design.
              </div>

              <div className="ticket-terms__clause">
                <strong>CLAUSE 4.0 — DATABASE MANAGEMENT &amp; INFRASTRUCTURE</strong>
                Full operational mastery of PostgreSQL, MongoDB, MySQL, Git Version Control, Docker Containerization, Vercel CI/CD, and Agile Sprint Delivery.
              </div>
            </div>

            <div className="ticket-hero__barcode">
              <span className="ticket-barcode" aria-hidden="true" />
              <div className="flex items-center gap-3">
                <InkStamp label="VERIFIED · PASSED" variant="navy" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleFlip();
                  }}
                  className="ticket-hero__flip-hint"
                >
                  ↺ FLIP FRONT
                </button>
                <span className="font-mono" aria-hidden="true">{t("ticket.serial")} · BACK-SIDE-STAMP</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
