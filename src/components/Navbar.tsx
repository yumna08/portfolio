"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import ThemeToggle from "@/components/ThemeToggle";
import LanguageSwitcher from "@/components/LanguageSwitcher";

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const { t } = useLanguage();

  const LINKS = [
    {
      href: "#about",
      label: t("nav.about"),
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
          <path d="M12 7c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3z" />
          <path d="M12 15c-2.21 0-4 1.79-4 4h8c0-2.21-1.79-4-4-4z" />
        </svg>
      ),
    },
    {
      href: "#skills",
      label: t("nav.skills"),
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
          <path d="M9 14l3-4 3 4M12 14v4" />
          <circle cx="12" cy="7" r="1" />
        </svg>
      ),
    },
    {
      href: "#projects",
      label: t("nav.projects"),
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
          <path d="M8 8h3v3H8zM13 8h3v3h-3zM8 13h3v3H8zM13 13h3v3h-3z" />
        </svg>
      ),
    },
    {
      href: "#experience",
      label: t("nav.experience"),
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
          <path d="M8 11l2 2 4-4" />
        </svg>
      ),
    },
    {
      href: "#contact",
      label: t("nav.contact"),
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
          <path d="M8 10.5h8M8 14h5" />
        </svg>
      ),
    },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-black/85 backdrop-blur-md border-b border-white/10 shadow-sm"
          : "bg-black/70 backdrop-blur-md md:bg-transparent md:backdrop-blur-none"
      } py-2.5 md:py-4`}
    >
      <div className="container mx-auto px-3 sm:px-4 flex flex-col gap-2.5 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-4">
        <div className="flex w-full items-center justify-between gap-2 md:hidden">
          <Link
            href="#home"
            className="font-mono text-xs font-bold tracking-[0.2em] uppercase text-white/90"
          >
            SY · DEV
          </Link>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>

        <div className="hidden md:block" aria-hidden="true" />

        <div className="flex justify-center gap-2 items-center">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-label={link.label}
              title={link.label}
              className="grid h-9 w-9 sm:h-10 sm:w-10 place-items-center rounded-md border border-white/20 bg-black/80 text-white backdrop-blur-md transition-all duration-300 hover:border-white/60 hover:bg-white hover:text-black focus-visible:border-white focus-visible:outline-none shadow-md"
            >
              {link.icon}
            </Link>
          ))}
        </div>

        <div className="hidden md:flex items-center justify-end gap-2">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
