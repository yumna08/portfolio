"use client";

import FadeInSection from "./FadeInSection";
import { motion } from "framer-motion";
import { useLanguage } from "@/contexts/LanguageContext";

export default function Skills() {
  const { t } = useLanguage();

  const skillCategories = [
    {
      id: "01",
      title: "Languages",
      skills: ["JavaScript", "TypeScript", "Python", "PHP", "C++", "SQL", "HTML", "CSS"],
    },
    {
      id: "02",
      title: t("skills.backend"),
      skills: ["Node.js", "Express.js", "Django", "PostgreSQL", "MongoDB", "MySQL", "Prisma"],
    },
    {
      id: "03",
      title: t("skills.frontend"),
      skills: ["React", "Next.js", "Tailwind CSS", "Bootstrap"],
    },
    {
      id: "04",
      title: t("skills.tools"),
      skills: ["VS Code", "GitHub", "Postman", "Notion"],
    }
  ];

  return (
    <section id="skills" className="py-24 bg-black border-t border-white/10 relative overflow-hidden">
      {/* Wave animation background */}
      <motion.svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1200 600"
        preserveAspectRatio="xMidYMid slice"
        animate={{ pathLength: [0, 1, 0] }}
        transition={{ repeat: Infinity, duration: 8, ease: "easeInOut" }}
      >
        <defs>
          <linearGradient id="waveGradientSkills" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.01)" />
          </linearGradient>
        </defs>
        <motion.path
          d="M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z"
          fill="url(#waveGradientSkills)"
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
                
                {/* Top accent line that expands on hover */}
                <div className="absolute top-0 left-0 w-0 h-[2px] bg-white transition-all duration-500 group-hover:w-full" />
                
                <div className="mb-8">
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/30 mb-2 font-mono group-hover:text-white/50 transition-colors">
                    // Stack
                  </p>
                  <h3 className="text-xl font-bold text-white tracking-widest uppercase">
                    {category.title}
                  </h3>
                </div>
                
                <ul className="flex flex-col gap-4">
                  {category.skills.map((skill) => (
                    <li key={skill} className="text-gray-400 text-sm flex items-center group/item cursor-default">
                      <span className="group-hover/item:text-white group-hover/item:translate-x-1 transition-all duration-300 font-medium tracking-wide">
                        {skill}
                      </span>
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
