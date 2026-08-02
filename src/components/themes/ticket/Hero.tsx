"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import InkStamp from "./InkStamp";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketHeroProps = {
  profile: PortfolioProfile;
};

export default function TicketHero({ profile }: TicketHeroProps) {
  const { t } = useLanguage();

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section id="home" className="ticket-hero">
      <div className="ticket-hero__pass">
        <div className="ticket-hero__meta" aria-hidden="true">
          <span>{t("ticket.boardingPass")}</span>
          <span className="font-mono">NO. SY-{new Date().getFullYear()}</span>
        </div>

        <div className="ticket-hero__grid">
          <motion.div
            className="ticket-hero__photo"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <Image
              src="/bestcarton.png"
              alt={t("hero.name")}
              width={180}
              height={180}
              className="ticket-hero__avatar"
              priority
            />
            <InkStamp label={t("ticket.open")} className="ticket-hero__stamp" />
          </motion.div>

          <motion.div
            className="ticket-hero__copy"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.08 }}
          >
            <p className="ticket-hero__eyebrow font-mono">{t("hero.role")}</p>
            <h1 className="ticket-hero__name">{t("hero.name")}</h1>
            <p className="ticket-hero__tagline">{t("hero.tagline")}</p>

            <div className="ticket-hero__fields font-mono">
              <div>
                <span>{t("ticket.from")}</span>
                <strong>{t("hero.location")}</strong>
              </div>
              <div>
                <span>{t("ticket.to")}</span>
                <strong>{t("ticket.nextBuild")}</strong>
              </div>
            </div>

            <div className="ticket-hero__actions">
              <button type="button" onClick={() => scrollTo("projects")}>
                {t("ticket.viewItinerary")}
              </button>
              <a href={profile.cvUrl || "/SIHAM_YIMAM_CV.pdf"} download="SIHAM_YIMAM_CV.pdf" target="_blank" rel="noopener noreferrer">
                {t("ticket.collectCv")}
              </a>
            </div>

            <div className="ticket-hero__links">
              <a href={profile.links.github} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
              <a href={profile.links.linkedin} target="_blank" rel="noopener noreferrer">
                LinkedIn
              </a>
              <a href={profile.links.telegram} target="_blank" rel="noopener noreferrer">
                Telegram
              </a>
              <a href={`mailto:${profile.email}`}>{t("ticket.email")}</a>
            </div>

            {/* Vintage Ink Stamps Row (above tear-line) */}
            <div className="ticket-hero__stamps-row" aria-hidden="true">
              <InkStamp label="VERIFIED" variant="navy" className="ticket-hero__badge-stamp ticket-hero__badge-stamp--1" />
              <InkStamp label="OPEN TO WORK" variant="red" className="ticket-hero__badge-stamp ticket-hero__badge-stamp--2" />
              <InkStamp label="REMOTE READY" variant="navy" className="ticket-hero__badge-stamp ticket-hero__badge-stamp--3" />
            </div>
          </motion.div>
        </div>

        {/* Perforated Tear-Line Perforations */}
        <div className="ticket-hero__perforation" aria-hidden="true" />

        <div className="ticket-hero__barcode" aria-hidden="true">
          <span className="ticket-barcode" />
          <span className="font-mono">{t("ticket.serial")} · SIHAMYIMAM-6</span>
        </div>
      </div>
    </section>
  );
}
