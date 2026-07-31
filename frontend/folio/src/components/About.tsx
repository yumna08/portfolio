"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import FadeInSection from "./FadeInSection";
import { motion } from "framer-motion";
import { useLanguage } from "@/contexts/LanguageContext";

type AboutProps = {
  profile: PortfolioProfile;
};

const About = ({ profile }: AboutProps) => {
  const { t } = useLanguage();

  return (
    <section id="about" className="bg-black py-24 border-t border-white/10 relative overflow-hidden">
      {/* Wave animation background */}
      <motion.svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1200 600"
        preserveAspectRatio="xMidYMid slice"
        animate={{ pathLength: [0, 1, 0] }}
        transition={{ repeat: Infinity, duration: 8, ease: "easeInOut" }}
      >
        <defs>
          <linearGradient id="waveGradientAbout" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.01)" />
          </linearGradient>
        </defs>
        <motion.path
          d="M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z"
          fill="url(#waveGradientAbout)"
          animate={{
            d: [
              "M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z",
              "M 0,250 Q 300,100 600,250 T 1200,250 L 1200,600 L 0,600 Z",
              "M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z",
              "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
              "M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z",
            ],
          }}
          transition={{ repeat: Infinity, duration: 10, ease: "easeInOut" }}
        />
        <motion.path
          d="M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z"
          fill="rgba(255,255,255,0.03)"
          animate={{
            d: [
              "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
              "M 0,280 Q 300,130 600,280 T 1200,280 L 1200,600 L 0,600 Z",
              "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
              "M 0,420 Q 300,270 600,420 T 1200,420 L 1200,600 L 0,600 Z",
              "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
            ],
          }}
          transition={{ repeat: Infinity, duration: 12, ease: "easeInOut", delay: 0.5 }}
        />
      </motion.svg>
      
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
                {t("about.bio1")}
              </p>
              <p className="text-base text-gray-400 leading-relaxed mt-4">
                {t("about.bio2")}
              </p>
            </div>
          </FadeInSection>

          <FadeInSection delay={0.15}>
            <div className="space-y-8 lg:mt-[5.5rem]">
              <div className="group relative border border-white/10 hover:border-white/30 p-8 bg-[#050505] transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_10px_40px_-10px_rgba(255,255,255,0.1)] cursor-default">
                <div className="absolute top-0 left-0 w-0 h-[2px] bg-white transition-all duration-500 group-hover:w-full" />
                <div className="mb-4">
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/30 mb-2 font-mono group-hover:text-white/50 transition-colors">
                    // {t("experience.title")}
                  </p>
                  <p className="text-xl font-bold text-white tracking-widest uppercase">
                    {t("experience.freelanceRole")}
                  </p>
                </div>
                <p className="text-sm text-gray-400 mt-4 font-mono group-hover:text-white transition-all duration-300">
                  {t("experience.freelanceCompany")} <span className="text-white/30 mx-2">|</span> {t("experience.freelancePeriod")}
                </p>
              </div>

              <div className="group relative border border-white/10 hover:border-white/30 p-8 bg-[#050505] transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_10px_40px_-10px_rgba(255,255,255,0.1)] cursor-default">
                <div className="absolute top-0 left-0 w-0 h-[2px] bg-white transition-all duration-500 group-hover:w-full" />
                <div className="mb-4">
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/30 mb-2 font-mono group-hover:text-white/50 transition-colors">
                    // {t("skills.title")}
                  </p>
                  <p className="text-xl font-bold text-white tracking-widest uppercase">
                    Full-Stack Architecture
                  </p>
                </div>
                <p className="text-sm text-gray-400 mt-4 font-mono group-hover:text-white transition-all duration-300 flex items-center">
                  {profile.skills.slice(0, 4).join(" · ")}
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
