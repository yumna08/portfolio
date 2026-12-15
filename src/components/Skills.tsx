"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import { getDisplaySkillGroups } from "@/lib/portfolio-display";
import FadeInSection from "./FadeInSection";
import WaveBackground from "./WaveBackground";
import { useLanguage } from "@/contexts/LanguageContext";

type SkillsProps = {
  profile: PortfolioProfile;
};

export default function Skills({ profile }: SkillsProps) {
  const { t } = useLanguage();
  const skillCategories = getDisplaySkillGroups(profile);

  return (
    <section id="skills" className="py-24 bg-black border-t border-white/10 relative overflow-hidden">
      <WaveBackground gradientId="waveGradientSkills" />

      <div className="container mx-auto px-4 relative z-10 max-w-6xl">
        <FadeInSection>
          <h2 className="text-4xl md:text-5xl font-black text-white mb-16 tracking-[0.2em] uppercase flex items-center gap-4">
            {t("skills.title")}
            <span className="h-[1px] flex-1 bg-white/20" />
          </h2>
        </FadeInSection>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {skillCategories.map((category, idx) => (
            <FadeInSection key={category.id} delay={idx * 0.1}>
              <div className="group relative h-full flex flex-col bg-[#050505] border border-white/10 hover:border-white/30 p-8 transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_10px_40px_-10px_rgba(255,255,255,0.1)]">
                <div className="absolute top-0 left-0 w-0 h-[2px] bg-white transition-all duration-500 group-hover:w-full" />

                <div className="mb-8">
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/30 mb-2 font-mono group-hover:text-white/50 transition-colors">
                    {"// Stack"}
                  </p>
                  <h3 className="text-xl font-bold text-white tracking-widest uppercase">
                    {category.title}
                  </h3>
                </div>

                <ul className="flex flex-col gap-4">
                  {category.skills.map((skill) => (
                    <li key={skill.name} className="text-gray-400 text-sm flex items-center justify-between gap-2 group/item cursor-default">
                      <span className="group-hover/item:text-white group-hover/item:translate-x-1 transition-all duration-300 font-medium tracking-wide">
                        {skill.name}
                      </span>
                      {skill.proficiency && (
                        <span className="font-mono text-[10px] uppercase text-white/35">
                          {skill.proficiency}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </FadeInSection>
          ))}
        </div>
      </div>
    </section>
  );
}
