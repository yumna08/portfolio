"use client";

import { useState, useRef, useEffect } from "react";
import { useLanguage, LANGUAGES, Language } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";

export default function LanguageSwitcher() {
  const { language, setLanguage, currentLanguageOption } = useLanguage();
  const { theme, mounted } = useTheme();
  const isTicket = !mounted || theme === "ticket";
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Select Language"
        aria-expanded={isOpen}
        title="Select Language"
        className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-md border backdrop-blur-md transition-all text-xs font-medium cursor-pointer ${
          isTicket
            ? "border-[#5a4838]/60 bg-[#2a2118] text-[#f4ead7] hover:bg-[#1f1711]"
            : "border-white/15 bg-black/50 text-white hover:bg-white/10 hover:border-white/40"
        }`}
      >
        <span className="text-base leading-none">{currentLanguageOption.flag}</span>
        <span className="uppercase tracking-wider text-xs">{currentLanguageOption.code}</span>
        <svg
          className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 rtl:right-auto rtl:left-0 mt-2 w-44 rounded-lg border border-white/20 bg-black/90 backdrop-blur-xl shadow-2xl z-50 py-1.5 overflow-hidden animate-in fade-in slide-in-from-top-2">
          <div className="px-3 py-1 text-[10px] font-semibold tracking-wider text-white/50 uppercase border-b border-white/10 mb-1">
            Language / اللغة
          </div>
          {LANGUAGES.map((lang) => {
            const isActive = language === lang.code;
            return (
              <button
                type="button"
                key={lang.code}
                onClick={() => {
                  setLanguage(lang.code as Language);
                  setIsOpen(false);
                }}
                className={`w-full text-left rtl:text-right px-3 py-2 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                  isActive
                    ? "bg-white/20 text-white font-semibold"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base">{lang.flag}</span>
                  <span>{lang.nativeName}</span>
                </div>
                {isActive && (
                  <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
