"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import { useTheme } from "@/contexts/ThemeContext";
import ThemeToggle from "@/components/ThemeToggle";
import ClassicPortfolio from "@/components/themes/classic";
import TicketPortfolio from "@/components/themes/ticket";

import LanguageSwitcher from "@/components/LanguageSwitcher";

type ThemeShellProps = {
  profile: PortfolioProfile;
};

export default function ThemeShell({ profile }: ThemeShellProps) {
  const { theme, mounted } = useTheme();

  // Until mounted, render default (ticket) to match SSR and avoid hydration mismatch.
  const activeTheme = mounted ? theme : "ticket";

  return (
    <>
      <div className="fixed top-3.5 right-4 z-[60] flex items-center gap-2">
        <ThemeToggle />
        <LanguageSwitcher />
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTheme}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          {activeTheme === "classic" ? (
            <ClassicPortfolio profile={profile} />
          ) : (
            <TicketPortfolio profile={profile} />
          )}
        </motion.div>
      </AnimatePresence>
    </>
  );
}
