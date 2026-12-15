"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import FadeInSection from "./FadeInSection";
import WaveBackground from "./WaveBackground";
import { useLanguage } from "@/contexts/LanguageContext";

type AboutProps = {
  profile: PortfolioProfile;
};

const About = ({ profile }: AboutProps) => {
  const { t, language } = useLanguage();
  const primaryExperience = profile.experience[0];
  const educationItems = (profile.educationItems ?? []).filter((e) => e.visible !== false);
  const primaryEducation = educationItems[0];
  const achievements = profile.achievements ?? [];
  const certifications = profile.certifications ?? [];

  return (
    <section id="about" className="bg-black py-24 border-t border-white/10 relative overflow-hidden">
      <WaveBackground gradientId="waveGradientAbout" />

      <div className="container mx-auto px-4 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-24 max-w-6xl mx-auto">
          <FadeInSection>
            <h2 className="text-4xl md:text-5xl font-black text-white mb-10 tracking-[0.2em] uppercase flex items-center gap-4">
              {t("about.title")}
              <span className="h-[1px] flex-1 bg-white/20" />
            </h2>

            <div className="relative pl-6 py-2 mt-8">
              <div className="absolute left-0 top-0 w-[2px] h-full bg-gradient-to-b from-white via-white/50 to-transparent" />
              <p className="text-lg md:text-xl font-light text-gray-400 leading-relaxed">
                {language === "en" ? profile.bio : t("about.bio1")}
              </p>
              <p className="text-base text-gray-400 leading-relaxed mt-4">
                {language === "en" ? profile.approach : t("about.bio2")}
              </p>
            </div>

            {(achievements.length > 0 || certifications.length > 0) && (
              <div className="mt-8 space-y-3 pl-6">
                {achievements.map((ach) => (
                  <div
                    key={ach.id}
                    className="border border-white/10 bg-[#050505] px-4 py-3 text-xs text-gray-300"
                  >
                    <span className="font-mono uppercase tracking-wider text-white">
                      {ach.title}
                    </span>
                    {(ach.issuer || ach.date) && (
                      <span className="ml-2 font-mono text-white/45">
                        {[ach.issuer, ach.date].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </div>
                ))}
                {certifications.map((cert) => (
                  <div
                    key={cert.id}
                    className="border border-white/10 bg-[#050505] px-4 py-3 text-xs text-gray-300"
                  >
                    <span className="font-mono uppercase tracking-wider text-white">
                      {cert.title}
                    </span>
                    <span className="ml-2 font-mono text-white/45">
                      {[cert.issuer, cert.date].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </FadeInSection>

          <FadeInSection delay={0.15}>
            <div className="space-y-8 lg:mt-[5.5rem]">
              <div className="group relative border border-white/10 hover:border-white/30 p-8 bg-[#050505] transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_10px_40px_-10px_rgba(255,255,255,0.1)] cursor-default">
                <div className="absolute top-0 left-0 w-0 h-[2px] bg-white transition-all duration-500 group-hover:w-full" />
                <div className="mb-4">
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/30 mb-2 font-mono group-hover:text-white/50 transition-colors">
                    {`// ${t("experience.title")}`}
                  </p>
                  <p className="text-xl font-bold text-white tracking-widest uppercase">
                    {primaryExperience ? primaryExperience.role : t("experience.freelanceRole")}
                  </p>
                </div>
                <p className="text-sm text-gray-400 mt-4 font-mono group-hover:text-white transition-all duration-300">
                  {primaryExperience ? primaryExperience.company : t("experience.freelanceCompany")}{" "}
                  <span className="text-white/30 mx-2">|</span>{" "}
                  {primaryExperience ? primaryExperience.period : t("experience.freelancePeriod")}
                </p>
              </div>

              <div className="group relative border border-white/10 hover:border-white/30 p-8 bg-[#050505] transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_10px_40px_-10px_rgba(255,255,255,0.1)] cursor-default">
                <div className="absolute top-0 left-0 w-0 h-[2px] bg-white transition-all duration-500 group-hover:w-full" />
                <div className="mb-4">
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/30 mb-2 font-mono group-hover:text-white/50 transition-colors">
                    {`// ${t("skills.title")}`}
                  </p>
                  <p className="text-xl font-bold text-white tracking-widest uppercase">
                    {primaryEducation ? primaryEducation.degree : profile.education.title}
                  </p>
                </div>
                <p className="text-sm text-gray-400 mt-4 font-mono group-hover:text-white transition-all duration-300 flex items-center">
                  {primaryEducation
                    ? `${primaryEducation.institution} · ${primaryEducation.startDate}${primaryEducation.endDate ? ` – ${primaryEducation.endDate}` : ""}`
                    : profile.skills.slice(0, 4).join(" · ")}
                </p>
              </div>

              <a
                href={profile.cvUrl}
                download
                className="group inline-flex items-center justify-center p-4 mt-4 bg-transparent text-white border border-white/30 hover:border-white hover:bg-white hover:text-black transition-all duration-300"
                aria-label={t("hero.downloadCv")}
                title={t("hero.downloadCv")}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:translate-y-1"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              </a>
            </div>
          </FadeInSection>
        </div>
      </div>
    </section>
  );
};

export default About;
