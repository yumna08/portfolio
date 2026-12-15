"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import FadeInSection from "./FadeInSection";
import WaveBackground from "./WaveBackground";
import { useLanguage } from "@/contexts/LanguageContext";

type ExperienceProps = {
  profile: PortfolioProfile;
};

export default function Experience({ profile }: ExperienceProps) {
  const { t } = useLanguage();
  const experiences = profile.experience;

  return (
    <section id="experience" className="py-20 bg-black border-t border-white/10 relative overflow-hidden">
      <WaveBackground gradientId="waveGradientExperience" />

      <div className="container mx-auto px-4 max-w-4xl relative z-10">
        <FadeInSection>
          <h2 className="text-3xl font-bold text-white mb-2">{t("experience.title")}</h2>
          <p className="text-[10px] uppercase tracking-widest text-white/50 mb-12">{t("experience.subtitle")}</p>
        </FadeInSection>

        <div className="space-y-0">
          {experiences.map((job, i) => (
            <FadeInSection key={job.id ?? `${job.company}-${job.role}-${i}`} delay={i * 0.1}>
              <div
                className={`grid grid-cols-1 lg:grid-cols-12 gap-4 py-10 ${
                  i !== experiences.length - 1 ? "border-b border-white/10" : ""
                }`}
              >
                <div className="lg:col-span-4">
                  <p className="text-sm text-white/60 font-mono">{job.period}</p>
                  <p className="text-sm text-white/50 mt-1">{job.location}</p>
                </div>
                <div className="lg:col-span-8">
                  <h3 className="text-xl font-bold text-white">{job.role}</h3>
                  <p className="text-white/60 text-sm mt-1">
                    {job.company}
                    <span className="hidden sm:inline"> · </span>
                    <span className="inline-block sm:hidden"><br /></span>
                    <span className="text-[10px] uppercase tracking-widest border border-white/20 px-2 py-0.5 ml-0 sm:ml-2">
                      {job.type}
                    </span>
                  </p>
                  <p className="text-sm text-white/80 mt-3 leading-relaxed">
                    {job.description}
                  </p>
                  {job.responsibilities && job.responsibilities.length > 0 && (
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-white/70">
                      {job.responsibilities.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </FadeInSection>
          ))}
        </div>
      </div>
    </section>
  );
}
