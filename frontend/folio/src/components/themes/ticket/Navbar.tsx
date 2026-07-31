"use client";

import { useLanguage } from "@/contexts/LanguageContext";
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
      <div className="ticket-nav__inner flex items-center justify-between">
        <a href="#home" className="ticket-nav__brand">
          SY · PASS
        </a>
        <div className="flex items-center gap-4">
          <ul className="ticket-nav__links">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
          <LanguageSwitcher />
        </div>
      </div>
    </nav>
  );
}
