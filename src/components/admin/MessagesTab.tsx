"use client";

import { useCallback, useEffect, useState } from "react";
import type { ContactMessage } from "@/lib/message-schema";
import ConfirmDialog from "./ConfirmDialog";
import type { MessageStats } from "./types";

type MessagesTabProps = {
  onStatsChange: (stats: MessageStats) => void;
};

type PaginatedMessagesResponse = {
  items: ContactMessage[];
  total: number;
  totalAll: number;
  unreadCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export default function MessagesTab({ onStatsChange }: MessagesTabProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "unread" | "read">("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedMessagesResponse>({
    items: [],
    total: 0,
    totalAll: 0,
    unreadCount: 0,
    page: 1,
    pageSize: 8,
    totalPages: 1,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ContactMessage | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchInbox = useCallback(
    async (nextPage: number, nextSearch: string, nextStatus: "all" | "unread" | "read") => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          paginated: "1",
          page: String(nextPage),
          pageSize: "8",
          status: nextStatus,
        });
        if (nextSearch.trim()) params.set("search", nextSearch.trim());

        const res = await fetch(`/api/admin/messages?${params.toString()}`);
        const json = (await res.json()) as PaginatedMessagesResponse & { error?: string };
        if (!res.ok) throw new Error(json.error || "Unable to load messages.");

        setData(json);
        onStatsChange({ total: json.totalAll, unreadCount: json.unreadCount });
        setSelectedId((prev) =>
          prev && json.items.some((item) => item.id === prev)
            ? prev
            : (json.items[0]?.id ?? null),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load messages.");
      } finally {
        setLoading(false);
      }
    },
    [onStatsChange],
  );

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      paginated: "1",
      page: String(page),
      pageSize: "8",
      status: statusFilter,
    });
    if (search.trim()) params.set("search", search.trim());

    fetch(`/api/admin/messages?${params.toString()}`)
      .then(async (res) => {
        const json = (await res.json()) as PaginatedMessagesResponse & { error?: string };
        if (!res.ok) throw new Error(json.error || "Unable to load messages.");
        return json;
      })
      .then((json) => {
        if (cancelled) return;
        setData(json);
        setError("");
        onStatsChange({ total: json.totalAll, unreadCount: json.unreadCount });
        setSelectedId((prev) =>
          prev && json.items.some((item) => item.id === prev)
            ? prev
            : (json.items[0]?.id ?? null),
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load messages.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, search, statusFilter, onStatsChange]);

  const selected = data.items.find((item) => item.id === selectedId) ?? null;

  const toggleRead = async (item: ContactMessage, nextRead: boolean) => {
    setError("");
    const res = await fetch("/api/admin/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, read: nextRead }),
    });
    if (!res.ok) {
      setError("Unable to update message status.");
      return;
    }
    await fetchInbox(page, search, statusFilter);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(
        `/api/admin/messages?id=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("Unable to delete message.");
      setDeleteTarget(null);
      await fetchInbox(page, search, statusFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete message.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white">Contact Inbox</h2>
          <p className="text-sm text-white/55">
            {data.totalAll} total message(s) · {data.unreadCount} unread
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchInbox(page, search, statusFilter)}
          className="border border-white/25 px-3 py-2 text-xs font-mono uppercase tracking-wider text-white hover:bg-white hover:text-black"
        >
          Refresh
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by sender, email, or message content..."
          className="w-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-white sm:max-w-sm"
        />
        <div className="flex gap-2">
          {(["all", "unread", "read"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setStatusFilter(status);
                setPage(1);
              }}
              className={`border px-3 py-1.5 text-xs font-mono uppercase ${
                statusFilter === status
                  ? "border-white bg-white text-black"
                  : "border-white/20 text-white/70 hover:border-white/40"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="border border-red-400/40 bg-red-500/10 p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {loading && data.items.length === 0 ? (
        <p className="text-sm text-white/50">Loading messages...</p>
      ) : data.items.length === 0 ? (
        <div className="border border-white/10 bg-[#09090c] p-8 text-center text-sm text-white/50">
          No messages match the current filters.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
          <div className="space-y-2">
            {data.items.map((item) => {
              const isSelected = item.id === selected?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full border p-4 text-left transition ${
                    isSelected
                      ? "border-white bg-white/10"
                      : item.read
                        ? "border-white/10 bg-[#09090c] hover:border-white/30"
                        : "border-white/25 bg-white/[0.04] hover:border-white/45"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-white">{item.name}</span>
                    {!item.read && (
                      <span className="border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] uppercase text-emerald-200">
                        Unread
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-white/55">{item.email}</p>
                  <p className="mt-2 line-clamp-2 text-xs text-white/70">{item.message}</p>
                  <p className="mt-2 font-mono text-[10px] text-white/35">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="border border-white/15 bg-[#09090c] p-6">
            {selected ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-white">{selected.name}</h3>
                    <a
                      href={`mailto:${selected.email}`}
                      className="text-sm text-emerald-300 underline"
                    >
                      {selected.email}
                    </a>
                    <p className="mt-1 font-mono text-[11px] text-white/45">
                      Received {new Date(selected.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`border px-2.5 py-1 font-mono text-[10px] uppercase ${
                      selected.read
                        ? "border-white/20 text-white/60"
                        : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                    }`}
                  >
                    {selected.read ? "Read" : "Unread"}
                  </span>
                </div>

                <div className="min-h-[160px] whitespace-pre-wrap text-sm leading-7 text-white/85">
                  {selected.message}
                </div>

                <div className="flex flex-wrap gap-3 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => void toggleRead(selected, !selected.read)}
                    className="border border-white/25 px-3 py-2 text-xs font-mono uppercase text-white hover:bg-white hover:text-black"
                  >
                    {selected.read ? "Mark Unread" : "Mark Read"}
                  </button>
                  <a
                    href={`mailto:${selected.email}`}
                    className="border border-white/25 px-3 py-2 text-xs font-mono uppercase text-white hover:bg-white hover:text-black"
                  >
                    Reply via Email ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(selected)}
                    className="border border-red-400/40 px-3 py-2 text-xs font-mono uppercase text-red-200 hover:bg-red-500/20"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-white/50">Select a message to read details.</p>
            )}
          </div>
        </div>
      )}

      {data.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-white/10 pt-4 text-xs font-mono">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="border border-white/20 px-3 py-1.5 uppercase text-white/80 disabled:opacity-40"
          >
            ← Previous
          </button>
          <span className="text-white/60">
            Page {data.page} of {data.totalPages} ({data.total} matching)
          </span>
          <button
            type="button"
            disabled={page >= data.totalPages}
            onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
            className="border border-white/20 px-3 py-1.5 uppercase text-white/80 disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Message"
        description={`Permanently delete the message from "${deleteTarget?.name ?? ""}"? This cannot be undone.`}
        confirmLabel="Delete Message"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
