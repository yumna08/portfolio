"use client";

import { useState } from "react";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import InkStamp from "./InkStamp";
import { useLanguage } from "@/contexts/LanguageContext";

type TicketContactProps = {
  profile: PortfolioProfile;
};

export default function TicketContact({ profile }: TicketContactProps) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const saveResponse = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });

      if (!saveResponse.ok) {
        const data = (await saveResponse.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || t("contact.errorMsg"));
      }

      setSent(true);
      setName("");
      setEmail("");
      setMessage("");
      setTimeout(() => setSent(false), 5000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("contact.errorMsg");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="contact" className="ticket-section">
      <div className="ticket-section__inner">
        <header className="ticket-section__header">
          <p className="font-mono">05 · {t("ticket.correspondence")}</p>
          <h2>{t("ticket.leaveNote")}</h2>
        </header>

        <div className="ticket-contact">
          <aside className="ticket-contact__card">
            <InkStamp label={t("ticket.reply")} />
            <p>{t("ticket.dropLine")}</p>
            <ul className="ticket-contact__details font-mono">
              <li>
                <span>{t("ticket.email")}</span>
                <a href={`mailto:${profile.email}`}>{profile.email}</a>
              </li>
              {profile && profile.phone ? (
                <li>
                  <span>{t("ticket.phone")}</span>
                  <a href={`tel:${(profile.phone || "").replace(/\s/g, "")}`}>{profile.phone}</a>
                </li>
              ) : null}
              <li>
                <span>{t("ticket.desk")}</span>
                <span>{t("hero.location")}</span>
              </li>
            </ul>
            <div className="ticket-barcode" aria-hidden="true" />
          </aside>

          <form onSubmit={handleSubmit} className="ticket-contact__form">
            <label htmlFor="ticket-name">
              {t("ticket.name")}
              <input
                id="ticket-name"
                type="text"
                required
                placeholder={t("contact.namePlaceholder")}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label htmlFor="ticket-email">
              {t("ticket.email")}
              <input
                id="ticket-email"
                type="email"
                required
                placeholder={t("contact.emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label htmlFor="ticket-message">
              {t("ticket.message")}
              <textarea
                id="ticket-message"
                required
                rows={5}
                placeholder={t("contact.messagePlaceholder")}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
            <button type="submit" disabled={loading}>
              {loading ? t("ticket.postmarking") : t("ticket.sendReceipt")}
            </button>
            {sent ? <p className="ticket-contact__ok">{t("ticket.stamped")}</p> : null}
            {error ? <p className="ticket-contact__err">{error}</p> : null}
          </form>
        </div>
      </div>
    </section>
  );
}
