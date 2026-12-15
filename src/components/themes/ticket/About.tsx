"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import InkStamp from "./InkStamp";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketAboutProps = {
  profile: PortfolioProfile;
};

export default function TicketAbout({ profile }: TicketAboutProps) {
  const { t, language } = useLanguage();
  const primaryExperience = profile.experience[0];
  const educationItems = (profile.educationItems ?? []).filter((e) => e.visible !== false);
  const primaryEdu = educationItems[0];
  const achievements = profile.achievements ?? [];
  const certifications = profile.certifications ?? [];

  return (
    <section id="about" className="ticket-section">
      <div className="ticket-section__inner">
        <header className="ticket-section__header">
          <p className="font-mono">01 · {t("ticket.manifest")}</p>
          <h2>{t("ticket.aboutPassenger")}</h2>
        </header>

        <div className="ticket-about">
          <div className="ticket-about__bio">
            <p>{language === "en" ? profile.bio : t("hero.bio")}</p>
            <p className="ticket-about__approach">
              {t("ticket.approach")}:{" "}
              <strong>{language === "en" ? profile.approach : t("about.approach")}</strong>
            </p>
            {(achievements.length > 0 || certifications.length > 0) && (
              <ul className="mt-4 space-y-1.5 text-xs font-mono">
                {achievements.map((ach) => (
                  <li key={ach.id}>
                    ★ {ach.title}
                    {ach.date ? ` (${ach.date})` : ""}
                  </li>
                ))}
                {certifications.map((cert) => (
                  <li key={cert.id}>
                    ◆ {cert.title} — {cert.issuer}
                    {cert.date ? ` (${cert.date})` : ""}
                  </li>
                ))}
              </ul>
            )}
            <InkStamp label={t("ticket.verified")} variant="navy" />
          </div>

          <dl className="ticket-about__facts font-mono">
            <div>
              <dt>{t("ticket.education")}</dt>
              <dd>
                {primaryEdu ? primaryEdu.degree : profile.education.title}
                <br />
                {primaryEdu
                  ? `${primaryEdu.institution} · ${primaryEdu.startDate}${primaryEdu.endDate ? ` – ${primaryEdu.endDate}` : ""}`
                  : `${profile.education.school} · ${profile.education.period}`}
              </dd>
            </div>
            <div>
              <dt>{t("ticket.base")}</dt>
              <dd>{language === "en" ? profile.city : t("hero.location")}</dd>
            </div>
            <div>
              <dt>{t("ticket.currentRole")}</dt>
              <dd>
                {primaryExperience ? primaryExperience.role : t("experience.freelanceRole")}
                <br />
                {primaryExperience
                  ? primaryExperience.company
                  : t("experience.freelanceCompany")}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
