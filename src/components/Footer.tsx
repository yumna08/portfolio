"use client";

import type { PortfolioProfile } from "@/lib/portfolio-schema";
import { useLanguage } from "@/contexts/LanguageContext";

type FooterProps = {
  profile: PortfolioProfile;
};

export default function Footer({ profile }: FooterProps) {
  const { t } = useLanguage();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/10 bg-transparent pt-8 pb-20 sm:pb-8">
      <div className="container mx-auto flex flex-col items-center justify-between gap-5 px-4 text-center sm:flex-row sm:text-left">
        <p className="text-xs font-black uppercase tracking-[0.28em] text-white">
          {profile.name.toUpperCase()}
        </p>

        <div className="flex gap-5 text-xs uppercase tracking-widest text-white/45">
          <a href={profile.links.github} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">
            GitHub
          </a>
          <a href={profile.links.linkedin} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">
            LinkedIn
          </a>
          <a href={profile.links.telegram} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">
            Telegram
          </a>
        </div>

        <p className="text-[10px] uppercase tracking-widest text-white/35">
          © {year} {profile.name.toUpperCase()}. {t("footer.rights")}
        </p>
      </div>
    </footer>
  );
}
