"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import type { ContactMessage } from "@/lib/message-schema";

type AdminPanelProps = {
  initialPortfolio: PortfolioProfile;
  authorized?: boolean;
  adminConfigured?: boolean;
};

type Tab = "portfolio" | "messages" | "rag";

export default function AdminPanel({
  initialPortfolio,
  authorized = false,
  adminConfigured = true,
}: AdminPanelProps) {
  const [isAuthorized, setIsAuthorized] = useState(authorized);
  const [activeTab, setActiveTab] = useState<Tab>("portfolio");
  const [portfolioText, setPortfolioText] = useState(JSON.stringify(initialPortfolio, null, 2));
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const signIn = async () => {
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret }),
      });

      const data = (await response.json()) as { error?: string; message?: string };

      if (!response.ok) {
        throw new Error(data.error || "Invalid secret.");
      }

      setIsAuthorized(true);
      setMessage(data.message || "Signed in.");
      setSecret("");
      window.location.reload();
    } catch (thrown) {
      setIsAuthorized(false);
      setError(thrown instanceof Error ? thrown.message : "Invalid secret.");
    }
  };

  const signOut = async () => {
    await fetch("/api/admin/session", { method: "DELETE" });
    window.location.reload();
  };

  const loadMessages = useCallback(async () => {
    setLoadingMessages(true);
    setError("");

    try {
      const response = await fetch("/api/admin/messages");
      const data = (await response.json()) as ContactMessage[] | { error?: string };

      if (!response.ok) {
        throw new Error("error" in data ? data.error : "Unable to load messages.");
      }

      setMessages(data as ContactMessage[]);
    } catch (thrown) {
      setError(thrown instanceof Error ? thrown.message : "Unable to load messages.");
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthorized && activeTab === "messages") {
      void loadMessages();
    }
  }, [isAuthorized, activeTab, loadMessages]);

  const previewStatus = useMemo(() => {
    try {
      JSON.parse(portfolioText);
      return "Valid JSON";
    } catch {
      return "Invalid JSON";
    }
  }, [portfolioText]);

  const unreadCount = messages.filter((m) => !m.read).length;

  const savePortfolio = async () => {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const parsed = JSON.parse(portfolioText) as unknown;
      const response = await fetch("/api/admin/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });

      const data = (await response.json()) as { error?: string; message?: string };

      if (!response.ok) {
        throw new Error(data.error || "Unable to save portfolio.");
      }

      setMessage(data.message || "Portfolio updated.");
    } catch (thrown) {
      setError(thrown instanceof Error ? thrown.message : "Unable to save portfolio.");
    } finally {
      setSaving(false);
    }
  };

  const uploadDocument = async () => {
    if (!selectedFile) {
      setError("Choose a file to upload first.");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/admin/rag-upload", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as { error?: string; message?: string };

      if (!response.ok) {
        throw new Error(data.error || "Upload failed.");
      }

      setMessage(data.message || "RAG document uploaded.");
      setSelectedFile(null);
    } catch (thrown) {
      setError(thrown instanceof Error ? thrown.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const toggleRead = async (id: string, read: boolean) => {
    const response = await fetch("/api/admin/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, read }),
    });

    if (!response.ok) {
      setError("Unable to update message.");
      return;
    }

    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, read } : m)));
  };

  const removeMessage = async (id: string) => {
    const response = await fetch(`/api/admin/messages?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      setError("Unable to delete message.");
      return;
    }

    setMessages((prev) => prev.filter((m) => m.id !== id));
    setMessage("Message deleted.");
  };

  if (!adminConfigured) {
    return (
      <main className="min-h-screen bg-black px-4 py-10 text-white">
        <section className="mx-auto max-w-xl border border-amber-400/30 bg-amber-500/10 p-6">
          <h1 className="text-2xl font-black uppercase tracking-[0.16em]">Admin Not Configured</h1>
          <p className="mt-3 text-sm leading-7 text-white/70">
            Add <code className="text-white">ADMIN_SECRET=your-strong-password</code> to{" "}
            <code className="text-white">frontend/folio/.env.local</code>, restart the server, then open{" "}
            <code className="text-white">/admin</code>.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black px-4 py-10 text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        {!isAuthorized ? (
          <section className="mx-auto w-full max-w-xl border border-white/10 bg-[#050505] p-6">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.35em] text-white/35">// Admin Login</p>
            <h1 className="text-3xl font-black uppercase tracking-[0.2em]">Enter Secret</h1>
            <p className="mt-3 text-sm leading-7 text-white/60">
              Protected admin area. Enter your secret to manage projects and messages.
            </p>
            <input
              type="password"
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && signIn()}
              placeholder="Admin secret"
              className="mt-6 w-full border border-white/10 bg-black/60 px-4 py-4 text-white outline-none"
            />
            <button
              type="button"
              onClick={signIn}
              className="mt-4 w-full border border-white/20 px-4 py-3 text-xs font-bold uppercase tracking-widest transition hover:bg-white hover:text-black"
            >
              Sign In
            </button>
            {(message || error) && (
              <div
                className={`mt-4 border p-4 text-sm ${error ? "border-red-400/30 bg-red-500/10 text-red-100" : "border-emerald-400/30 bg-emerald-500/10 text-emerald-100"}`}
              >
                {error || message}
              </div>
            )}
          </section>
        ) : (
          <>
            <section className="border border-white/10 bg-white/5 p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.35em] text-white/35">// Admin</p>
                  <h1 className="text-3xl font-black uppercase tracking-[0.2em]">Control Panel</h1>
                  <p className="mt-2 text-sm text-white/60">Manage portfolio content and contact messages.</p>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  className="border border-white/20 px-4 py-2 text-xs font-bold uppercase tracking-widest transition hover:bg-white hover:text-black"
                >
                  Sign Out
                </button>
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                {([
                  ["portfolio", "Projects & Profile"],
                  ["messages", `Messages${unreadCount ? ` (${unreadCount})` : ""}`],
                  ["rag", "RAG Upload"],
                ] as const).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`border px-4 py-2 text-xs font-mono uppercase tracking-[0.18em] transition ${
                      activeTab === tab
                        ? "border-white bg-white text-black"
                        : "border-white/20 text-white/70 hover:border-white/40"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            {activeTab === "portfolio" && (
              <section className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
                <div className="border border-white/10 bg-[#050505] p-4">
                  <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                    <div>
                      <h2 className="text-lg font-bold uppercase tracking-[0.18em]">Portfolio JSON</h2>
                      <p className="text-xs uppercase tracking-[0.25em] text-white/35">{previewStatus}</p>
                    </div>
                    <button
                      type="button"
                      onClick={savePortfolio}
                      disabled={saving}
                      className="border border-white/20 px-4 py-2 text-xs font-bold uppercase tracking-widest transition hover:bg-white hover:text-black disabled:opacity-50"
                    >
                      {saving ? "Saving..." : "Save Portfolio"}
                    </button>
                  </div>

                  <textarea
                    value={portfolioText}
                    onChange={(event) => setPortfolioText(event.target.value)}
                    spellCheck={false}
                    className="min-h-[680px] w-full resize-y border border-white/10 bg-black/60 px-4 py-4 font-mono text-[12px] leading-6 text-white outline-none"
                  />
                </div>

                <section className="border border-white/10 bg-[#050505] p-5 text-sm leading-7 text-white/60">
                  <h2 className="text-lg font-bold uppercase tracking-[0.18em] text-white">What you can edit</h2>
                  <ul className="mt-3 space-y-2">
                    <li>Name, bio, skills, and contact details.</li>
                    <li>Projects (title, links, tags, images).</li>
                    <li>Experience entries.</li>
                  </ul>
                </section>
              </section>
            )}

            {activeTab === "messages" && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold uppercase tracking-[0.18em]">Inbox</h2>
                  <button
                    type="button"
                    onClick={() => void loadMessages()}
                    className="border border-white/20 px-3 py-2 text-xs font-mono uppercase tracking-[0.18em] text-white/80 transition hover:bg-white hover:text-black"
                  >
                    Refresh
                  </button>
                </div>

                {loadingMessages ? (
                  <p className="text-sm text-white/50">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="border border-white/10 bg-[#050505] p-6 text-sm text-white/50">No messages yet.</p>
                ) : (
                  messages.map((item) => (
                    <article
                      key={item.id}
                      className={`border p-5 ${item.read ? "border-white/10 bg-[#050505]" : "border-white/25 bg-white/5"}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-white">{item.name}</p>
                          <a href={`mailto:${item.email}`} className="text-sm text-white/60 underline">
                            {item.email}
                          </a>
                          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/35">
                            {new Date(item.createdAt).toLocaleString()}
                          </p>
                        </div>
                        {!item.read && (
                          <span className="rounded-full border border-white/30 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/80">
                            New
                          </span>
                        )}
                      </div>
                      <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-gray-300">{item.message}</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleRead(item.id, !item.read)}
                          className="border border-white/20 px-3 py-2 text-xs font-mono uppercase tracking-[0.16em] text-white/80 transition hover:bg-white hover:text-black"
                        >
                          {item.read ? "Mark Unread" : "Mark Read"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeMessage(item.id)}
                          className="border border-red-400/30 px-3 py-2 text-xs font-mono uppercase tracking-[0.16em] text-red-200 transition hover:bg-red-500/20"
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </section>
            )}

            {activeTab === "rag" && (
              <section className="max-w-xl border border-white/10 bg-[#050505] p-5">
                <h2 className="text-lg font-bold uppercase tracking-[0.18em]">RAG Upload</h2>
                <p className="mt-2 text-sm leading-6 text-white/55">
                  Upload text documents for the AI assistant.
                </p>

                <input
                  type="file"
                  onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
                  className="mt-4 block w-full border border-white/10 bg-black/40 px-3 py-3 text-sm text-white file:mr-4 file:border-0 file:bg-white file:px-3 file:py-2 file:text-black"
                />

                <button
                  type="button"
                  onClick={uploadDocument}
                  disabled={uploading}
                  className="mt-4 w-full border border-white/20 px-4 py-3 text-xs font-bold uppercase tracking-widest transition hover:bg-white hover:text-black disabled:opacity-50"
                >
                  {uploading ? "Uploading..." : "Upload for RAG"}
                </button>
              </section>
            )}

            {(message || error) && (
              <section
                className={`border p-5 text-sm leading-7 ${error ? "border-red-400/30 bg-red-500/10 text-red-100" : "border-emerald-400/30 bg-emerald-500/10 text-emerald-100"}`}
              >
                {error || message}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
