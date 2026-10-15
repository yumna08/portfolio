"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";

type Message = {
  role: "user" | "assistant";
  content: string;
};

export default function AiAssistant() {
  const { t, language } = useLanguage();
  const { theme } = useTheme();
  const isTicket = theme === "ticket";

  const [question, setQuestion] = useState("");
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: t("aiAssistant.welcome"),
    },
  ]);
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages((current) => {
      if (current.length === 1 && current[0].role === "assistant") {
        return [{ role: "assistant", content: t("aiAssistant.welcome") }];
      }
      return current;
    });
  }, [language, t]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (open) {
      scrollToBottom();
    }
  }, [messages, loading, open]);

  const suggestions: string[] = t("aiAssistant.quickPrompts") || [
    "What are Siham's top skills?",
    "Tell me about her RAG AI project.",
    "Is Siham available for freelance work?",
  ];

  const askAssistant = async (prompt: string) => {
    const cleanPrompt = prompt.trim();

    if (!cleanPrompt || loading) {
      return;
    }

    setQuestion("");
    setLoading(true);

    // Exclude only the initial welcome message (index 0 assistant message)
    // to preserve all actual conversation turns in exact chronological order.
    const history = messages
      .filter((m, idx) => !(idx === 0 && m.role === "assistant"))
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((current) => [...current, { role: "user", content: cleanPrompt }]);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: cleanPrompt,
          locale: language,
          history,
        }),
      });

      const data = (await response.json()) as {
        answer?: string;
        error?: string;
      };

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.answer || data.error || "I could not answer that right now.",
        },
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: "I could not connect to the assistant right now.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void askAssistant(question);
  };

  return (
    <>
      {open && (
        <div
          className={`fixed bottom-20 right-4 rtl:right-auto rtl:left-4 z-[60] w-[calc(100vw-2rem)] max-w-md p-4 md:right-6 md:rtl:right-auto md:rtl:left-6 md:p-5 transition-all duration-300 ${isTicket
              ? "border border-[#c5beaa] bg-[#f4efe0] text-[#2c2824] shadow-[0_20px_80px_rgba(0,0,0,0.25)] font-mono"
              : "border border-white/10 bg-[#0a0a0c] text-white shadow-[0_20px_80px_rgba(0,0,0,0.65)]"
            }`}
        >
          {/* Top accent bar */}
          <div
            className={`absolute top-0 left-0 rtl:left-auto rtl:right-0 h-[2px] w-16 ${isTicket ? "bg-[#2c2824]" : "bg-white"
              }`}
          />

          {/* Header */}
          <div
            className={`mb-4 flex items-center justify-between gap-4 border-b pb-4 ${isTicket ? "border-[#d8d0bc]" : "border-white/10"
              }`}
          >
            <div>
              <p
                className={`font-mono text-[10px] uppercase tracking-[0.3em] ${isTicket ? "text-[#7a7265]" : "text-white/40"
                  }`}
              >
                {"// ASSISTANT"}
              </p>
              <h2
                className={`mt-1 text-sm font-bold uppercase tracking-widest ${isTicket ? "text-[#2c2824]" : "text-white"
                  }`}
              >
                {t("aiAssistant.title")}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className={`grid h-10 w-10 place-items-center border transition-all duration-300 ${isTicket
                  ? "border-[#a8a08d] text-[#2c2824] hover:bg-[#2c2824] hover:text-[#f4efe0]"
                  : "border-white/20 text-white hover:bg-white hover:text-black"
                }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>

          {/* Prompt Suggestions */}
          <div className="mb-4 flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => askAssistant(suggestion)}
                className={`border px-3 py-2 text-left rtl:text-right text-[9px] font-bold uppercase tracking-wider transition-all duration-300 disabled:opacity-50 ${isTicket
                    ? "border-[#b8b09c] bg-[#e9e3d0] text-[#2c2824] hover:bg-[#2c2824] hover:text-[#f4efe0]"
                    : "border-white/20 bg-white/5 text-white hover:bg-white hover:text-black"
                  }`}
                disabled={loading}
              >
                {suggestion}
              </button>
            ))}
          </div>

          {/* Chat Messages scroll area */}
          <div
            className={`mb-4 h-[320px] overflow-y-auto border p-3 ${isTicket
                ? "border-[#d0c8b4] bg-[#eae4d2]/70"
                : "border-white/10 bg-black/40"
              }`}
          >
            <div className="space-y-3">
              {messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`max-w-[92%] border p-3 text-sm leading-6 ${message.role === "user"
                      ? isTicket
                        ? "ml-auto rtl:ml-0 rtl:mr-auto border-[#2c2824] bg-[#2c2824] text-[#f4efe0]"
                        : "ml-auto rtl:ml-0 rtl:mr-auto border-white/30 bg-white text-black"
                      : isTicket
                        ? "border-[#cfc7b3] bg-[#ffffff] text-[#2c2824] shadow-sm"
                        : "border-white/10 bg-[#141417] text-gray-200"
                    }`}
                >
                  <p
                    className={`mb-2 font-mono text-[10px] uppercase tracking-[0.3em] ${message.role === "user"
                        ? isTicket
                          ? "text-[#c5beaa]"
                          : "text-black/60"
                        : isTicket
                          ? "text-[#8c8475]"
                          : "text-white/40"
                      }`}
                  >
                    {message.role === "user"
                      ? language === "ar"
                        ? "أنت"
                        : "You"
                      : language === "ar"
                        ? "المساعد"
                        : "Assistant"}
                  </p>
                  <div className="text-sm break-words overflow-x-auto">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        a: ({ node, ...props }) => (
                          <a
                            {...props}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline underline-offset-2 hover:opacity-80 transition-opacity break-all"
                          />
                        ),
                        p: ({ node, ...props }) => (
                          <p className="mb-2 last:mb-0 leading-6" {...props} />
                        ),
                        ul: ({ node, ...props }) => (
                          <ul className="list-inside list-disc mb-2 leading-6" {...props} />
                        ),
                        ol: ({ node, ...props }) => (
                          <ol className="list-inside list-decimal mb-2 leading-6" {...props} />
                        ),
                        li: ({ node, ...props }) => (
                          <li className="mb-1" {...props} />
                        ),
                        code: ({ node, className, children, ...props }) => (
                          <code
                            className={`${className || ""} font-mono text-xs px-1.5 py-0.5 rounded bg-black/15 dark:bg-white/10 break-all`}
                            {...props}
                          >
                            {children}
                          </code>
                        ),
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  </div>
                </div>
              ))}

              {loading && (
                <div
                  className={`inline-flex items-center border px-4 py-3 text-sm ${isTicket
                      ? "border-[#cfc7b3] bg-[#ffffff] text-[#2c2824]"
                      : "border-white/10 bg-[#141417] text-gray-300"
                    }`}
                >
                  <span className="flex items-center gap-1.5 py-0.5">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-current [animation-delay:-0.3s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-current [animation-delay:-0.15s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-current" />
                  </span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Question Input Form */}
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={t("aiAssistant.placeholder")}
              className={`min-h-11 flex-1 border px-3 py-2 text-sm outline-none transition-all duration-300 ${isTicket
                  ? "border-[#b8b09c] bg-[#ffffff] text-[#2c2824] placeholder:text-[#8c8475] focus:border-[#2c2824]"
                  : "border-white/10 bg-black/50 text-white placeholder:text-white/30 focus:border-white/40 focus:bg-black"
                }`}
            />
            <button
              type="submit"
              disabled={loading}
              aria-label="Ask assistant"
              className={`grid min-h-11 w-12 place-items-center border transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-50 ${isTicket
                  ? "border-[#2c2824] bg-[#2c2824] text-[#f4efe0] hover:bg-[#45423d]"
                  : "border-white/30 bg-white text-black hover:bg-gray-200"
                }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M5 12h14" />
                <path d="m13 5 7 7-7 7" />
              </svg>
            </button>
          </form>
        </div>
      )}

      {/* Floating Trigger Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI assistant"
          className={`fixed right-4 rtl:right-auto rtl:left-4 top-1/2 z-[70] grid h-14 w-14 -translate-y-1/2 place-items-center border shadow-[0_14px_40px_rgba(0,0,0,0.3)] transition-all duration-300 md:right-6 md:rtl:right-auto md:rtl:left-6 ${isTicket
              ? "border-[#c5beaa] bg-[#2c2824] text-[#f4efe0] hover:bg-[#f4efe0] hover:text-[#2c2824]"
              : "border-white/30 bg-black text-white hover:bg-white hover:text-black"
            }`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M12 8V4H8" />
            <rect width="16" height="12" x="4" y="8" rx="2" />
            <path d="M2 14h2" />
            <path d="M20 14h2" />
            <path d="M15 13v2" />
            <path d="M9 13v2" />
          </svg>
        </button>
      )}
    </>
  );
}
