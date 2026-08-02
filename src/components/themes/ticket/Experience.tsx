"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import InkStamp from "./InkStamp";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketExperienceProps = {
  profile: PortfolioProfile;
};

export default function TicketExperience({ profile }: TicketExperienceProps) {
  const { t } = useLanguage();

  const experiences = [
    {
      role: t("experience.internRole"),
      company: t("experience.internCompany"),
      period: t("experience.internPeriod"),
      location: t("experience.internLoc"),
      description: t("experience.internDesc"),
      type: "internship",
    },
    {
      role: t("experience.trackerRole"),
      company: t("experience.trackerCompany"),
      period: t("experience.trackerPeriod"),
      location: t("experience.trackerLoc"),
      description: t("experience.trackerDesc"),
      type: "backend",
    },
    {
      role: t("experience.freelanceRole"),
      company: t("experience.freelanceCompany"),
      period: t("experience.freelancePeriod"),
      location: t("experience.freelanceLoc"),
      description: t("experience.freelanceDesc"),
      type: "solutions",
    },
  ];

  return (
    <section id="experience" className="ticket-section">
      <div className="ticket-section__inner">
        <header className="ticket-section__header">
          <p className="font-mono">04 · {t("ticket.logbook")}</p>
          <h2>{t("ticket.experienceStamps")}</h2>
        </header>

        <ol className="ticket-experience">
          {experiences.map((job) => (
            <li key={`${job.role}-${job.period}`} className="ticket-experience__item">
              <div className="ticket-experience__period font-mono">{job.period}</div>
              <div className="ticket-experience__body">
                <div className="ticket-experience__title-row">
                  <h3>{job.role}</h3>
                  <InkStamp label={job.type.toUpperCase()} variant="navy" />
                </div>
                <p className="ticket-experience__company">
                  {job.company} · {job.location}
                </p>
                <p>{job.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
