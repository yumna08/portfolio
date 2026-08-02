import { promises as fs } from "fs";
import path from "path";
import { contactMessageSchema, type ContactMessage, type ContactMessageInput } from "./message-schema";

const storageDir = path.join(process.cwd(), "folio-data");
const messagesFile = path.join(storageDir, "messages.json");

async function ensureStorage() {
  await fs.mkdir(storageDir, { recursive: true });
}

async function readAll(): Promise<ContactMessage[]> {
  await ensureStorage();

  try {
    const raw = await fs.readFile(messagesFile, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        try {
          return contactMessageSchema.parse(item);
        } catch {
          return null;
        }
      })
      .filter((item): item is ContactMessage => item !== null);
  } catch {
    return [];
  }
}

async function writeAll(messages: ContactMessage[]) {
  await ensureStorage();
  await fs.writeFile(messagesFile, `${JSON.stringify(messages, null, 2)}\n`, "utf8");
}

export async function listMessages() {
  const messages = await readAll();
  return messages.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function addMessage(input: ContactMessageInput) {
  const messages = await readAll();
  const entry: ContactMessage = {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    createdAt: new Date().toISOString(),
    read: false,
  };

  messages.unshift(entry);
  await writeAll(messages);
  return entry;
}

export async function setMessageRead(id: string, read: boolean) {
  const messages = await readAll();
  const index = messages.findIndex((m) => m.id === id);
  if (index === -1) return null;

  messages[index] = { ...messages[index], read };
  await writeAll(messages);
  return messages[index];
}

export async function deleteMessage(id: string) {
  const messages = await readAll();
  const next = messages.filter((m) => m.id !== id);
  if (next.length === messages.length) return false;

  await writeAll(next);
  return true;
}
