"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketFooterProps = {
  profile: PortfolioProfile;
};

export default function TicketFooter({ profile }: TicketFooterProps) {
  const { t, language } = useLanguage();
  const year = new Date().getFullYear();

  return (
    <footer className="ticket-footer">
      <div className="ticket-footer__inner">
        <p className="ticket-footer__brand">
          {language === "en" ? profile.name : t("hero.name")}
        </p>
        <div className="ticket-footer__links">
          <a href={profile.links.github} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <a href={profile.links.linkedin} target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
          <a href={profile.links.telegram} target="_blank" rel="noopener noreferrer">
            Telegram
          </a>
        </div>
        <p className="ticket-footer__copy font-mono">
          © {year} · {t("ticket.endOfRoll")} · {t("footer.rights")}
        </p>
        <div className="ticket-barcode ticket-barcode--footer" aria-hidden="true" />
      </div>
    </footer>
  );
}
