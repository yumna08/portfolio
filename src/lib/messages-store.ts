import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  contactMessageSchema,
  type ContactMessage,
  type ContactMessageInput,
} from "./message-schema";

const primaryStorageDir = path.join(/*turbopackIgnore: true*/ process.cwd(), "folio-data");
const primaryMessagesFile = path.join(/*turbopackIgnore: true*/ primaryStorageDir, "messages.json");
const fallbackMessagesFile = path.join(/*turbopackIgnore: true*/ os.tmpdir(), "folio-messages.json");
const REDIS_MESSAGES_KEY = "folio:cms:messages";

const REDIS_MESSAGES_CAS_LUA = `
local current = redis.call('GET', KEYS[1])
if ARGV[1] == '__NONE__' then
  if current then
    return {'CONFLICT'}
  end
  redis.call('SET', KEYS[1], ARGV[2])
  return {'OK'}
end
if current ~= ARGV[1] then
  return {'CONFLICT'}
end
redis.call('SET', KEYS[1], ARGV[2])
return {'OK'}
`;

let memoryStore: ContactMessage[] = [];
let messageMutex: Promise<void> = Promise.resolve();

async function withMessageLock<T>(task: () => Promise<T>): Promise<T> {
  const prev = messageMutex;
  let release!: () => void;
  messageMutex = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await task();
  } finally {
    release();
  }
}

function isUpstashConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  );
}

async function upstashCommand<T = unknown>(command: unknown[]): Promise<T | null> {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!baseUrl || !token) return null;

  const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([command]),
  });

  if (!res.ok) return null;
  const payload = (await res.json()) as { result?: T }[];
  return (payload?.[0]?.result ?? null) as T | null;
}

function parseMessagesList(rawValue: unknown): ContactMessage[] {
  if (!Array.isArray(rawValue)) return [];
  return rawValue
    .map((item) => {
      try {
        return contactMessageSchema.parse(item);
      } catch {
        return null;
      }
    })
    .filter((item): item is ContactMessage => item !== null);
}

async function readLocalMessages(): Promise<ContactMessage[]> {
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ primaryMessagesFile, "utf8");
    const loaded = parseMessagesList(JSON.parse(raw));
    memoryStore = loaded;
    return loaded;
  } catch {
    try {
      const raw = await fs.readFile(/*turbopackIgnore: true*/ fallbackMessagesFile, "utf8");
      const loaded = parseMessagesList(JSON.parse(raw));
      memoryStore = loaded;
      return loaded;
    } catch {
      return [...memoryStore];
    }
  }
}

async function atomicWriteFile(targetPath: string, content: string): Promise<void> {
  const dir = path.dirname(targetPath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = path.join(
    /*turbopackIgnore: true*/ dir,
    `.${path.basename(targetPath)}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`,
  );
  await fs.writeFile(/*turbopackIgnore: true*/ tempPath, content, "utf8");
  await fs.rename(/*turbopackIgnore: true*/ tempPath, /*turbopackIgnore: true*/ targetPath);
}

async function readAll(): Promise<ContactMessage[]> {
  if (isUpstashConfigured()) {
    try {
      const raw = await upstashCommand<string>(["GET", REDIS_MESSAGES_KEY]);
      if (typeof raw === "string" && raw.length > 0) {
        const loaded = parseMessagesList(JSON.parse(raw));
        memoryStore = loaded;
        return loaded;
      }
      const seeded = await readLocalMessages();
      if (seeded.length > 0) {
        await upstashCommand(["SET", REDIS_MESSAGES_KEY, JSON.stringify(seeded)]);
      }
      return seeded;
    } catch {
      // fallback to local read
    }
  }
  return readLocalMessages();
}

async function writeAll(messages: ContactMessage[]) {
  memoryStore = messages;
  const serialized = `${JSON.stringify(messages, null, 2)}\n`;

  if (isUpstashConfigured()) {
    try {
      await upstashCommand(["SET", REDIS_MESSAGES_KEY, serialized]);
    } catch {
      // continue to local write fallback
    }
  }

  try {
    await atomicWriteFile(primaryMessagesFile, serialized);
  } catch {
    try {
      await atomicWriteFile(fallbackMessagesFile, serialized);
    } catch (err) {
      const code = err instanceof Error ? err.name : "write_error";
      console.warn(`Unable to persist messages to filesystem (${code}).`);
    }
  }
}

export async function listMessages() {
  const messages = await readAll();
  return [...messages].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export type MessageQueryOptions = {
  search?: string;
  status?: "all" | "read" | "unread";
  page?: number;
  pageSize?: number;
};

export async function queryMessages(options: MessageQueryOptions = {}) {
  const all = await listMessages();
  const unreadCount = all.filter((m) => !m.read).length;

  const status = options.status ?? "all";
  const search = options.search?.trim().toLowerCase() ?? "";

  const filtered = all.filter((item) => {
    if (status === "read" && !item.read) return false;
    if (status === "unread" && item.read) return false;
    if (!search) return true;
    return (
      item.name.toLowerCase().includes(search) ||
      item.email.toLowerCase().includes(search) ||
      item.message.toLowerCase().includes(search)
    );
  });

  const pageSize = Math.max(1, Math.min(50, options.pageSize ?? 10));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, options.page ?? 1));
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    totalAll: all.length,
    unreadCount,
    page,
    pageSize,
    totalPages,
  };
}

async function mutateMessages<T>(
  mutator: (current: ContactMessage[]) => { next: ContactMessage[]; result: T; changed: boolean },
): Promise<T> {
  if (isUpstashConfigured()) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const raw = await upstashCommand<string>(["GET", REDIS_MESSAGES_KEY]);
      const current =
        typeof raw === "string" && raw.length > 0
          ? parseMessagesList(JSON.parse(raw))
          : await readLocalMessages();

      const { next, result, changed } = mutator([...current]);
      if (!changed) {
        return result;
      }

      const serialized = `${JSON.stringify(next, null, 2)}\n`;
      const expectedPrev = typeof raw === "string" && raw.length > 0 ? raw : "__NONE__";
      const cas = await upstashCommand<[string]>([
        "EVAL",
        REDIS_MESSAGES_CAS_LUA,
        "1",
        REDIS_MESSAGES_KEY,
        expectedPrev,
        serialized,
      ]);

      if (Array.isArray(cas) && cas[0] === "OK") {
        memoryStore = next;
        try {
          await atomicWriteFile(primaryMessagesFile, serialized);
        } catch {
          // ignore on read-only serverless
        }
        return result;
      }
    }
    throw new Error("Concurrent message modification conflict.");
  }

  return withMessageLock(async () => {
    const current = await readAll();
    const { next, result, changed } = mutator([...current]);
    if (changed) {
      await writeAll(next);
    }
    return result;
  });
}

export async function addMessage(input: ContactMessageInput) {
  return mutateMessages((messages) => {
    const entry: ContactMessage = {
      ...input,
      id: `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    messages.unshift(entry);
    return { next: messages, result: entry, changed: true };
  });
}

export async function setMessageRead(id: string, read: boolean) {
  return mutateMessages((messages) => {
    const index = messages.findIndex((m) => m.id === id);
    if (index === -1) return { next: messages, result: null, changed: false };
    messages[index] = { ...messages[index], read };
    return { next: messages, result: messages[index], changed: true };
  });
}

export async function deleteMessage(id: string) {
  return mutateMessages((messages) => {
    const next = messages.filter((m) => m.id !== id);
    if (next.length === messages.length) {
      return { next: messages, result: false, changed: false };
    }
    return { next, result: true, changed: true };
  });
}

export async function replaceMessagesForRestore(messages: ContactMessage[]) {
  return withMessageLock(async () => {
    const validated = parseMessagesList(messages);
    await writeAll(validated);
    return validated;
  });
}
