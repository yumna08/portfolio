"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import InkStamp from "./InkStamp";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketAboutProps = {
  profile: PortfolioProfile;
};

export default function TicketAbout({ profile }: TicketAboutProps) {
  const { t } = useLanguage();

  return (
    <section id="about" className="ticket-section">
      <div className="ticket-section__inner">
        <header className="ticket-section__header">
          <p className="font-mono">01 · {t("ticket.manifest")}</p>
          <h2>{t("ticket.aboutPassenger")}</h2>
        </header>

        <div className="ticket-about">
          <div className="ticket-about__bio">
            <p>{t("hero.bio")}</p>
            <p className="ticket-about__approach">
              {t("ticket.approach")}: <strong>{t("about.approach")}</strong>
            </p>
            <InkStamp label={t("ticket.verified")} variant="navy" />
          </div>

          <dl className="ticket-about__facts font-mono">
            <div>
              <dt>{t("ticket.education")}</dt>
              <dd>
                {t("about.educationRole")}
                <br />
                {t("about.educationTitle")} · {t("about.educationPeriod")}
              </dd>
            </div>
            <div>
              <dt>{t("ticket.base")}</dt>
              <dd>{t("hero.location")}</dd>
            </div>
            <div>
              <dt>{t("ticket.currentRole")}</dt>
              <dd>
                {t("experience.freelanceRole")}
                <br />
                {t("experience.freelanceCompany")}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
