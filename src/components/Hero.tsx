"use client";

import Image from "next/image";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import { motion, useReducedMotion } from "framer-motion";
import { useLanguage } from "@/contexts/LanguageContext";

type HeroProps = {
  profile: PortfolioProfile;
};

const Hero = ({ profile }: HeroProps) => {
  const { t, language } = useLanguage();
  const reducedMotion = useReducedMotion();

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div id="home" className="relative min-h-screen flex items-center justify-center overflow-hidden pt-28 md:pt-16">
      <div className="absolute inset-0 z-0 overflow-hidden">
        {/* Split background - Inclined */}
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-black" />
          <div 
            className="hidden md:block absolute inset-0 bg-white"
            style={{ clipPath: 'polygon(0 0, 53% 0, 47% 100%, 0 100%)' }}
          />
        </div>

        <motion.div
          className="absolute left-[8%] top-[18%] h-44 w-44 rounded-full bg-black/5 blur-3xl"
          animate={{ x: [0, 28, 0], y: [0, -18, 0], scale: [1, 1.12, 1] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute right-[10%] top-[12%] h-56 w-56 rounded-full bg-white/6 blur-3xl"
          animate={{ x: [0, -24, 0], y: [0, 22, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-[12%] left-[42%] h-72 w-72 rounded-full bg-black/5 blur-3xl"
          animate={{ x: [0, 16, 0], y: [0, 16, 0], scale: [1, 1.1, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -left-24 top-16 h-72 w-72 rounded-full bg-black/5 blur-3xl"
          animate={{ x: [0, 60, 0], y: [0, 30, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-white/5 blur-3xl"
          animate={{ x: [0, -40, 0], y: [0, -24, 0], scale: [1, 1.12, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
        />
        <div
          className="absolute inset-0 overflow-hidden opacity-40 md:opacity-60 mix-blend-difference"
        >
          <motion.svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full"
            viewBox="0 0 1200 600"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <linearGradient id="waveGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.15)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.02)" />
              </linearGradient>
            </defs>
            <motion.path
              d="M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z"
              fill="url(#waveGradient)"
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
              fill="rgba(255,255,255,0.05)"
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
        </div>
      </div>

      <div className="relative z-10 w-full flex flex-col md:flex-row min-h-screen">
        <motion.div 
          initial={reducedMotion ? false : { opacity: 0, x: -40, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          viewport={{ once: true }}
          className="relative w-full md:w-1/2 md:min-h-screen flex flex-col gap-6 items-center justify-center bg-white md:bg-transparent px-6 pt-10 pb-14 md:py-8 [clip-path:polygon(0_0,100%_0,100%_92%,0_100%)] md:[clip-path:none]"
        >
          <motion.div
            initial={reducedMotion ? false : { scale: 0.86, rotate: -6, y: 22, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, y: 0, opacity: 1 }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            whileHover={reducedMotion ? undefined : { scale: 1.045, rotate: 2, y: -6 }}
            className="relative"
          >
            <motion.div
              aria-hidden="true"
              className="absolute -inset-8 rounded-full bg-black/5 blur-2xl"
              animate={reducedMotion ? undefined : { opacity: [0.35, 0.8, 0.35], scale: [0.98, 1.08, 0.98] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.div
              aria-hidden="true"
              className="absolute -inset-2 rounded-full border border-black/10 md:border-black/5"
              animate={reducedMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
            />
            <Image
              src={profile.avatarUrl || "/bestcarton.png"}
              alt={profile.name}
              width={232}
              height={290}
              unoptimized
              className="relative rounded-full shadow-2xl w-[192px] h-[240px] md:w-[232px] md:h-[290px] object-cover object-top"
              priority
            />
          </motion.div>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.7 }}
            className="flex gap-8 text-black z-30 mt-4 p-4 rounded-full bg-black/5 backdrop-blur-sm border border-black/5 shadow-sm"
          >
            <a href={profile.links.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="hover:text-gray-600 hover:-translate-y-2 hover:scale-110 drop-shadow-md transition-all duration-300">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.2c3-.3 6-1.5 6-7a5.2 5.2 0 0 0-1.5-3.8 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.6a12 12 0 0 0-6 0C5.3 1.1 4.2 1.4 4.2 1.4a4.2 4.2 0 0 0-.1 3.2A5.2 5.2 0 0 0 2.6 12c0 5.4 3 6.7 6 7-.3.3-.5.7-.5 1.5v4"></path></svg>
            </a>
            <a href={profile.links.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="hover:text-blue-600 hover:-translate-y-2 hover:scale-110 drop-shadow-md transition-all duration-300">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path><rect width="4" height="12" x="2" y="9"></rect><circle cx="4" cy="4" r="2"></circle></svg>
            </a>
            <a href={profile.links.telegram} target="_blank" rel="noopener noreferrer" aria-label="Telegram" className="hover:text-blue-500 hover:-translate-y-2 hover:scale-110 drop-shadow-md transition-all duration-300">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4Z"></path><path d="M22 2 11 13"></path></svg>
            </a>
            <a href={`mailto:${profile.email}`} aria-label="Email" className="hover:text-red-500 hover:-translate-y-2 hover:scale-110 drop-shadow-md transition-all duration-300">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg>
            </a>
          </motion.div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, x: 72, y: 20 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: 0.95, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          viewport={{ once: true }}
          className="w-full md:w-1/2 md:min-h-screen flex flex-col items-center justify-center px-6 py-10 md:py-8"
        >
          <motion.span
            aria-hidden="true"
            className="mb-4 inline-flex h-1 w-24 rounded-full bg-white/60"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 96, opacity: 1 }}
            transition={{ delay: 0.08, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.5 }}
            className="text-xs uppercase tracking-[0.2em] text-white/70 mix-blend-difference mb-3"
          >
            Dev.
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 22, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ delay: 0.22, duration: 0.8 }}
            className="text-4xl md:text-6xl font-black text-white font-playfair mix-blend-difference text-center md:text-left uppercase tracking-widest hover:tracking-[0.25em] transition-all duration-500 ease-in-out cursor-default"
            style={{ textShadow: "0 0 20px rgba(255,255,255,0.8)" }}
          >
            {language === "en" ? profile.name : t("hero.name")}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.7 }}
            className="text-lg text-white/90 mix-blend-difference mt-2 font-medium"
          >
            {language === "en" ? profile.role : t("hero.role")}
          </motion.p>
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.7 }}
            className="text-sm text-white/70 mix-blend-difference mt-3 max-w-sm text-center md:text-left leading-relaxed"
          >
            {language === "en" ? profile.tagline : t("hero.tagline")}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.7 }}
            className="flex flex-wrap gap-3 mt-8 justify-center md:justify-start"
          >
            <button
              onClick={() => scrollTo("projects")}
              className="px-6 py-3 bg-white text-black text-xs font-bold uppercase tracking-wider hover:bg-gray-100 transition cursor-pointer hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(255,255,255,0.15)]"
            >
              {t("hero.viewWork")}
            </button>
            <a
              href={profile.cvUrl || "/SIHAM_YIMAM_CV.pdf"}
              download="SIHAM_YIMAM_CV.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 border border-white/30 text-white text-xs font-bold uppercase tracking-wider hover:bg-white/10 transition hover:-translate-y-1"
            >
              {t("hero.downloadCv")}
            </a>
          </motion.div>

          <motion.button
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65, duration: 0.7 }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => scrollTo("contact")}
            className="mt-4 text-sm text-white/80 underline underline-offset-4 hover:text-white mix-blend-difference cursor-pointer bg-transparent border-0"
          >
            {t("hero.contactMe")}
          </motion.button>

        </motion.div>
      </div>
    </div>
  );
};

export default Hero;
