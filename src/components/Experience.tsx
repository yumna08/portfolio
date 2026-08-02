"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import FadeInSection from "./FadeInSection";
import { motion } from "framer-motion";
import { useLanguage } from "@/contexts/LanguageContext";

type ExperienceProps = {
  profile: PortfolioProfile;
};

export default function Experience({ profile }: ExperienceProps) {
  const { t } = useLanguage();

  const experiences = [
    {
      role: t("experience.internRole"),
      company: t("experience.internCompany"),
      period: t("experience.internPeriod"),
      location: t("experience.internLoc"),
      description: t("experience.internDesc"),
      type: "Internship",
    },
    {
      role: t("experience.trackerRole"),
      company: t("experience.trackerCompany"),
      period: t("experience.trackerPeriod"),
      location: t("experience.trackerLoc"),
      description: t("experience.trackerDesc"),
      type: "Backend",
    },
    {
      role: t("experience.freelanceRole"),
      company: t("experience.freelanceCompany"),
      period: t("experience.freelancePeriod"),
      location: t("experience.freelanceLoc"),
      description: t("experience.freelanceDesc"),
      type: "AI & Full-Stack",
    },
  ];

  return (
    <section id="experience" className="py-20 bg-black border-t border-white/10 relative overflow-hidden">
      {/* Wave animation background */}
      <motion.svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1200 600"
        preserveAspectRatio="xMidYMid slice"
        animate={{ pathLength: [0, 1, 0] }}
        transition={{ repeat: Infinity, duration: 8, ease: "easeInOut" }}
      >
        <defs>
          <linearGradient id="waveGradientExperience" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.01)" />
          </linearGradient>
        </defs>
        <motion.path
          d="M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z"
          fill="url(#waveGradientExperience)"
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

      <div className="container mx-auto px-4 max-w-4xl relative z-10">
        <FadeInSection>
          <h2 className="text-3xl font-bold text-white mb-2">{t("experience.title")}</h2>
          <p className="text-[10px] uppercase tracking-widest text-white/50 mb-12">{t("experience.subtitle")}</p>
        </FadeInSection>

        <div className="space-y-0">
          {experiences.map((job, i) => (
            <FadeInSection key={job.role} delay={i * 0.1}>
              <div
                className={`grid grid-cols-1 lg:grid-cols-12 gap-4 py-10 ${
                  i !== experiences.length - 1
                    ? "border-b border-white/10"
                    : ""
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
                </div>
              </div>
            </FadeInSection>
          ))}
        </div>
      </div>
    </section>
  );
}
