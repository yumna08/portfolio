"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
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
          ? "bg-black/80 backdrop-blur-md shadow-sm"
          : "bg-transparent"
      } py-4`}
    >
      <div className="container mx-auto px-4 flex justify-between sm:justify-center items-center gap-4">
        <div className="flex gap-2 items-center">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-label={link.label}
              title={link.label}
              className="grid h-10 w-10 place-items-center border border-white/10 text-white mix-blend-difference transition-all duration-300 hover:border-white/40 hover:bg-white hover:text-black focus-visible:border-white focus-visible:outline-none"
            >
              {link.icon}
            </Link>
          ))}
        </div>
        <div className="flex items-center">
          <LanguageSwitcher />
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
