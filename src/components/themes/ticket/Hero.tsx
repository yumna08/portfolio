"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import InkStamp from "./InkStamp";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketHeroProps = {
  profile: PortfolioProfile;
};

export default function TicketHero({ profile }: TicketHeroProps) {
  const { t } = useLanguage();
  const [siteUrl, setSiteUrl] = useState("https://sihamyimam.vercel.app");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setSiteUrl(window.location.origin);
    }
  }, []);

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
          </motion.div>
        </div>

        <div className="ticket-hero__barcode" aria-label="Ticket verification and QR code">
          <div className="flex items-center gap-3">
            <span className="ticket-barcode" aria-hidden="true" />
            <span className="font-mono">{t("ticket.serial")} · SIHAMYIMAM-6</span>
          </div>

          <div className="ticket-hero__qr-stamp flex flex-col items-center border border-[var(--ticket-ink)] p-1.5 bg-[var(--ticket-paper)] shadow-sm">
            <QRCodeSVG
              value={siteUrl}
              size={48}
              bgColor="transparent"
              fgColor="#2a2118"
              level="L"
            />
            <span className="mt-1 font-mono text-[7.5px] uppercase tracking-widest text-[var(--ticket-muted)] select-none">
              SCAN TO BOARD
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
