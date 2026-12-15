"use client";

import { useLanguage } from "@/contexts/LanguageContext";
import ThemeToggle from "@/components/ThemeToggle";
import LanguageSwitcher from "@/components/LanguageSwitcher";

export default function TicketNavbar() {
  const { t } = useLanguage();

  const LINKS = [
    { href: "#about", label: t("nav.about") },
    { href: "#skills", label: t("nav.skills") },
    { href: "#projects", label: t("nav.projects") },
    { href: "#experience", label: t("nav.experience") },
    { href: "#contact", label: t("nav.contact") },
  ];

  return (
    <nav className="ticket-nav" aria-label="Primary">
      <div className="ticket-nav__inner flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <a href="#home" className="ticket-nav__brand order-1 shrink-0">
          SY · PASS
        </a>
        <div className="flex items-center gap-1.5 sm:gap-2 order-2 md:order-3 shrink-0">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
        <ul className="ticket-nav__links order-3 w-full md:order-2 md:w-auto md:flex-1 md:justify-center">
          {LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
