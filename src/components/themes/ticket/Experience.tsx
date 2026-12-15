"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import InkStamp from "./InkStamp";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketExperienceProps = {
  profile: PortfolioProfile;
};

export default function TicketExperience({ profile }: TicketExperienceProps) {
  const { t } = useLanguage();
  const experiences = profile.experience;

  return (
    <section id="experience" className="ticket-section">
      <div className="ticket-section__inner">
        <header className="ticket-section__header">
          <p className="font-mono">04 · {t("ticket.logbook")}</p>
          <h2>{t("ticket.experienceStamps")}</h2>
        </header>

        <ol className="ticket-experience">
          {experiences.map((job, idx) => (
            <li
              key={job.id ?? `${job.role}-${job.period}-${idx}`}
              className="ticket-experience__item"
            >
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
                {job.responsibilities && job.responsibilities.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs opacity-85">
                    {job.responsibilities.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
