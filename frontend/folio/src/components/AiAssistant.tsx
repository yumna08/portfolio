"use client";

import { FormEvent, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLanguage } from "@/contexts/LanguageContext";

type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: { id: string; title: string }[];
};

export default function AiAssistant() {
  const { t } = useLanguage();
  const [question, setQuestion] = useState("");
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: t("aiAssistant.welcome"),
    },
  ]);
  const [loading, setLoading] = useState(false);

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
    setMessages((current) => [...current, { role: "user", content: cleanPrompt }]);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: cleanPrompt }),
      });

      const data = (await response.json()) as {
        answer?: string;
        error?: string;
        sources?: { id: string; title: string }[];
      };

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.answer || data.error || "I could not answer that right now.",
          sources: data.sources,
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
        <div className="fixed bottom-24 right-4 rtl:right-auto rtl:left-4 z-[60] w-[calc(100vw-2rem)] max-w-md border border-white/10 bg-[#050505] p-4 shadow-[0_20px_80px_rgba(0,0,0,0.65)] md:right-6 md:rtl:right-auto md:rtl:left-6 md:p-5">
          <div className="absolute top-0 left-0 rtl:left-auto rtl:right-0 h-[2px] w-16 bg-white" />
          <div className="mb-4 flex items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/30">
                {"// RAG"}
              </p>
              <h2 className="mt-1 text-sm font-bold uppercase tracking-widest text-white">
                {t("aiAssistant.title")}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="grid h-10 w-10 place-items-center border border-white/20 text-white transition-all duration-300 hover:bg-white hover:text-black"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => askAssistant(suggestion)}
                className="border border-white/20 px-3 py-2 text-left rtl:text-right text-[9px] font-bold uppercase tracking-wider text-white transition-all duration-300 hover:bg-white hover:text-black disabled:opacity-50"
                disabled={loading}
              >
                {suggestion}
              </button>
            ))}
          </div>

          <div className="mb-4 h-[320px] overflow-y-auto border border-white/10 bg-black/30 p-3">
            <div className="space-y-3">
              {messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`max-w-[92%] border p-3 text-sm leading-6 ${
                    message.role === "user"
                      ? "ml-auto rtl:ml-0 rtl:mr-auto border-white/30 bg-white text-black"
                      : "border-white/10 bg-[#050505] text-gray-300"
                  }`}
                >
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.3em] opacity-50">
                    {message.role === "user" ? "You" : "Assistant"}
                  </p>
                  <div className="text-sm">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        a: ({ node, ...props }) => (
                          <a {...props} target="_blank" rel="noopener noreferrer" className="underline decoration-white/30 hover:decoration-white transition-colors" />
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
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  </div>
                  {message.sources && message.sources.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {message.sources.map((source) => (
                        <span
                          key={source.id}
                          className="border border-white/10 px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-white/50"
                        >
                          {source.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="max-w-[92%] border border-white/10 bg-[#050505] p-3 text-sm text-gray-400">
                  Searching portfolio knowledge...
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={t("aiAssistant.placeholder")}
              className="min-h-11 flex-1 border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition-all duration-300 placeholder:text-white/30 focus:border-white/50 focus:bg-black"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label="Ask assistant"
              className="grid min-h-11 w-12 place-items-center border border-white/30 text-white transition-all duration-300 hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14" />
                <path d="m13 5 7 7-7 7" />
              </svg>
            </button>
          </form>
        </div>
      )}

      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI assistant"
          className="fixed right-4 rtl:right-auto rtl:left-4 top-1/2 z-[70] grid h-14 w-14 -translate-y-1/2 place-items-center border border-white/30 bg-black text-white shadow-[0_14px_40px_rgba(0,0,0,0.45)] transition-all duration-300 hover:bg-white hover:text-black md:right-6 md:rtl:right-auto md:rtl:left-6"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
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
