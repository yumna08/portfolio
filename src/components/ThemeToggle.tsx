"use client";

import { motion } from "framer-motion";
import { useTheme } from "@/contexts/ThemeContext";

export default function ThemeToggle() {
  const { theme, setTheme, mounted } = useTheme();

  if (!mounted) {
    return (
      <div
        className="fixed top-4 right-4 z-[60] h-11 w-11 rounded-full opacity-0"
        aria-hidden="true"
      />
    );
  }

  const isTicket = theme === "ticket";
  const nextTheme = isTicket ? "classic" : "ticket";
  const label = isTicket ? "Switch to classic theme" : "Switch to ticket theme";

  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => setTheme(nextTheme)}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      whileTap={{ scale: 0.94 }}
      className="theme-toggle fixed top-4 right-4 z-[60] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {isTicket ? (
        <span className="theme-toggle-punch" aria-hidden="true">
          <svg viewBox="0 0 40 40" className="h-10 w-10" fill="none">
            <rect
              x="4"
              y="8"
              width="32"
              height="24"
              rx="2"
              fill="var(--ticket-paper)"
              stroke="var(--ticket-ink)"
              strokeWidth="1.5"
            />
            <circle cx="20" cy="20" r="5" fill="var(--ticket-kraft)" stroke="var(--ticket-ink)" strokeWidth="1.2" />
            <circle cx="20" cy="20" r="2.2" fill="var(--ticket-bg)" />
            <path
              d="M10 14h4M26 14h4M10 26h4M26 26h4"
              stroke="var(--ticket-ink)"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.45"
            />
          </svg>
        </span>
      ) : (
        <span className="theme-toggle-switch" aria-hidden="true">
          <span className={`theme-toggle-switch-track ${theme === "classic" ? "is-classic" : ""}`}>
            <span className="theme-toggle-switch-thumb" />
          </span>
        </span>
      )}
    </motion.button>
  );
}
