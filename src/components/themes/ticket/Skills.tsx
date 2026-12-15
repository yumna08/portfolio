"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import { getDisplaySkillGroups } from "@/lib/portfolio-display";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketSkillsProps = {
  profile: PortfolioProfile;
};

export default function TicketSkills({ profile }: TicketSkillsProps) {
  const { t } = useLanguage();
  const categories = getDisplaySkillGroups(profile);

  return (
    <section id="skills" className="ticket-section">
      <div className="ticket-section__inner">
        <header className="ticket-section__header">
          <p className="font-mono">02 · {t("ticket.equipment")}</p>
          <h2>{t("ticket.skillsLedger")}</h2>
        </header>

        <div className="ticket-skills-groups">
          {categories.map((category) => (
            <div key={category.id} className="ticket-skills-group">
              <header className="ticket-skills-group__header">
                <span className="font-mono">{category.id}</span>
                <h3>{category.title}</h3>
              </header>
              <ul className="ticket-skills">
                {category.skills.map((skill, index) => (
                  <li key={skill.name} className="ticket-skills__item">
                    <span className="font-mono">{String(index + 1).padStart(2, "0")}</span>
                    <span>{skill.name}</span>
                    <span className="ticket-skills__dots" aria-hidden="true" />
                    <span className="font-mono ticket-skills__mark">
                      {skill.proficiency || "OK"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
