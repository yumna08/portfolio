"use client";

import { motion } from "framer-motion";
import { useTheme } from "@/contexts/ThemeContext";

export default function ThemeToggle() {
  const { theme, setTheme, mounted } = useTheme();

  if (!mounted) {
    return (
      <div
        className="fixed top-4 right-4 z-[60] h-10 w-32 rounded-full opacity-0"
        aria-hidden="true"
      />
    );
  }

  const isTicket = theme === "ticket";
  const nextTheme = isTicket ? "classic" : "ticket";
  const label = isTicket ? "Switch to Classic Dark Theme" : "Switch to Vintage Ticket Theme";

  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => setTheme(nextTheme)}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.95 }}
      className={`fixed top-4 right-4 z-[60] flex items-center gap-2.5 rounded-full px-3.5 py-1.5 font-mono text-xs shadow-xl backdrop-blur-md border transition-all duration-300 ${
        isTicket
          ? "bg-[#2a2118] text-[#f4ead7] border-[#5a4838]/70 hover:bg-[#1f1711] shadow-[0_4px_16px_rgba(42,33,24,0.35)]"
          : "bg-white/10 text-white border-white/25 hover:bg-white/20 hover:border-white/50 shadow-[0_4px_20px_rgba(255,255,255,0.12)]"
      }`}
    >
      <div className="flex items-center gap-1.5">
        <span className={`inline-block h-2 w-2 rounded-full ${isTicket ? "bg-[#d97706]" : "bg-emerald-400"} animate-pulse`} />
        <span className="font-bold tracking-widest text-[10.5px] uppercase">
          {isTicket ? "TICKET THEME" : "CLASSIC DARK"}
        </span>
      </div>

      {/* Switch Toggle Knob */}
      <div
        className={`relative flex h-5 w-9 items-center rounded-full p-0.5 transition-colors duration-300 ${
          isTicket ? "bg-[#423427]" : "bg-white/20"
        }`}
      >
        <motion.div
          className={`h-4 w-4 rounded-full shadow-md flex items-center justify-center text-[9px] ${
            isTicket ? "bg-[#f4ead7] text-[#2a2118]" : "bg-white text-black"
          }`}
          animate={{ x: isTicket ? 0 : 16 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        >
          {isTicket ? "🎫" : "🌙"}
        </motion.div>
      </div>
    </motion.button>
  );
}
