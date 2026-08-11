"use client";

import { useState } from "react";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import FadeInSection from "./FadeInSection";
import { motion } from "framer-motion";
import { useLanguage } from "@/contexts/LanguageContext";

type ContactProps = {
  profile: PortfolioProfile;
};

export default function Contact({ profile }: ContactProps) {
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

  const contactLinks = [
    {
      label: t("contact.directEmail"),
      value: profile.email,
      href: `mailto:${profile.email}`,
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect width="18" height="14" x="3" y="5" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
      ),
    },
    ...(profile.phone
      ? [
          {
            label: "Phone",
            value: profile.phone,
            href: `tel:${profile.phone.replace(/\s/g, "")}`,
            icon: (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M22 16.92v2a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 3.2 2 2 0 0 1 4.11 1h2a2 2 0 0 1 2 1.72c.13.96.35 1.9.66 2.81a2 2 0 0 1-.45 2.11L7.48 8.48a16 16 0 0 0 8 8l.84-.84a2 2 0 0 1 2.11-.45c.91.31 1.85.53 2.81.66A2 2 0 0 1 22 16.92Z" />
              </svg>
            ),
          },
        ]
      : []),
    {
      label: t("contact.locationLabel"),
      value: profile.city,
      href: "#contact",
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      ),
    },
  ];

  return (
    <section id="contact" className="relative overflow-hidden bg-black py-24 border-t border-white/10">
      {/* Wave animation background */}
      <motion.svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1200 600"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="waveGradientContact" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.01)" />
          </linearGradient>
        </defs>
        <motion.path
          d="M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z"
          fill="url(#waveGradientContact)"
          animate={{
            d: [
              "M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z",
              "M 0,250 Q 300,100 600,250 T 1200,250 L 1200,600 L 0,600 Z",
              "M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z",
              "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
              "M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z",
            ],
          }}
          transition={{ repeat: Infinity, duration: 10, ease: "easeInOut" }}
        />
        <motion.path
          d="M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z"
          fill="rgba(255,255,255,0.03)"
          animate={{
            d: [
              "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
              "M 0,280 Q 300,130 600,280 T 1200,280 L 1200,600 L 0,600 Z",
              "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
              "M 0,420 Q 300,270 600,420 T 1200,420 L 1200,600 L 0,600 Z",
              "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
            ],
          }}
          transition={{ repeat: Infinity, duration: 12, ease: "easeInOut", delay: 0.5 }}
        />
      </motion.svg>
      <div className="container relative z-10 mx-auto px-4">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
          <FadeInSection>
            <div className="group relative flex h-full flex-col justify-between gap-10 border border-white/10 bg-[#050505] p-8 transition-all duration-500 hover:border-white/30 hover:-translate-y-2 hover:shadow-[0_10px_40px_-10px_rgba(255,255,255,0.1)]">
              <div className="absolute top-0 left-0 h-[2px] w-0 bg-white transition-all duration-500 group-hover:w-full" />
              <div>
                <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.3em] text-white/30 transition-colors group-hover:text-white/50">
                  {"// Contact"}
                </p>
                <h2 className="text-4xl md:text-5xl font-black text-white mb-8 tracking-[0.2em] uppercase flex items-center gap-4">
                  {t("contact.title")}
                  <span className="h-[1px] flex-1 bg-white/20" />
                </h2>
                <p className="max-w-md text-lg font-light leading-relaxed text-gray-400">
                  {t("contact.subtitle")}
                </p>
              </div>

              <div className="space-y-4">
                {contactLinks.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    className="group/link flex items-center gap-4 border border-white/10 bg-black/30 p-4 transition-all duration-300 hover:border-white/30 hover:bg-white hover:text-black"
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center border border-white/20 bg-white text-black transition-all duration-300 group-hover/link:border-black/20 group-hover/link:bg-black group-hover/link:text-white">
                      {item.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-mono text-[10px] uppercase tracking-[0.3em] text-white/30 transition-colors group-hover/link:text-black/50">
                        {item.label}
                      </span>
                      <span className="mt-1 block break-words text-sm font-semibold text-white transition-colors group-hover/link:text-black">
                        {item.value}
                      </span>
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </FadeInSection>

          <FadeInSection delay={0.1}>
            <form onSubmit={handleSubmit} className="relative border border-white/10 bg-[#050505] p-8 text-white transition-all duration-500 hover:border-white/30">
              <div className="absolute top-0 left-0 h-[2px] w-16 bg-white" />
              <div className="mb-8 flex items-center justify-between gap-4 border-b border-white/10 pb-6">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/30">
                    {"// Message"}
                  </p>
                  <h3 className="mt-2 text-2xl font-bold uppercase tracking-widest text-white">
                    {t("contact.title")}
                  </h3>
                </div>
                <div className="hidden h-14 w-14 place-items-center border border-white/20 bg-white text-black sm:grid">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" />
                  </svg>
                </div>
              </div>
              <div className="space-y-6">
                <div>
                  <label htmlFor="name" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.3em] text-white/30">
                    01 {t("contact.nameLabel")}
                  </label>
                  <input
                    id="name"
                    type="text"
                    required
                    placeholder={t("contact.namePlaceholder")}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border border-white/10 bg-black/30 px-4 py-4 text-white outline-none transition-all duration-300 focus:border-white/50 focus:bg-black"
                  />
                </div>
                <div>
                  <label htmlFor="email" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.3em] text-white/30">
                    02 {t("contact.emailLabel")}
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    placeholder={t("contact.emailPlaceholder")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-white/10 bg-black/30 px-4 py-4 text-white outline-none transition-all duration-300 focus:border-white/50 focus:bg-black"
                  />
                </div>
                <div>
                  <label htmlFor="message" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.3em] text-white/30">
                    03 {t("contact.messageLabel")}
                  </label>
                  <textarea
                    id="message"
                    required
                    rows={4}
                    placeholder={t("contact.messagePlaceholder")}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="min-h-36 w-full resize-none border border-white/10 bg-black/30 px-4 py-4 text-white outline-none transition-all duration-300 focus:border-white/50 focus:bg-black"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="group flex w-full cursor-pointer items-center justify-center gap-3 border border-white/30 bg-transparent px-6 py-4 text-xs font-bold uppercase tracking-wider text-white transition-all duration-300 hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>{loading ? t("contact.sending") : t("contact.sendBtn")}</span>
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 transition group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M5 12h14" />
                    <path d="m13 5 7 7-7 7" />
                  </svg>
                </button>
                {sent && (
                  <p className="border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-300">
                    ✓ {t("contact.successMsg")}
                  </p>
                )}
                {error && (
                  <p className="border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                    ✗ {error}
                  </p>
                )}
              </div>
            </form>
          </FadeInSection>
        </div>
      </div>
    </section>
  );
}
