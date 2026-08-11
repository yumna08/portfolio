import { promises as fs } from "fs";
import path from "path";
import os from "os";
import { contactMessageSchema, type ContactMessage, type ContactMessageInput } from "./message-schema";

const primaryStorageDir = path.join(process.cwd(), "folio-data");
const primaryMessagesFile = path.join(primaryStorageDir, "messages.json");
const fallbackMessagesFile = path.join(os.tmpdir(), "folio-messages.json");

let memoryStore: ContactMessage[] = [];
let initialized = false;

async function getStorageFile(): Promise<string> {
  try {
    await fs.mkdir(primaryStorageDir, { recursive: true });
    return primaryMessagesFile;
  } catch {
    return fallbackMessagesFile;
  }
}

async function readAll(): Promise<ContactMessage[]> {
  const filePath = await getStorageFile();

  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return memoryStore;
    const loaded = parsed
      .map((item) => {
        try {
          return contactMessageSchema.parse(item);
        } catch {
          return null;
        }
      })
      .filter((item): item is ContactMessage => item !== null);
    
    if (loaded.length > 0) {
      memoryStore = loaded;
    }
    return memoryStore;
  } catch {
    return memoryStore;
  }
}

async function writeAll(messages: ContactMessage[]) {
  memoryStore = messages;
  try {
    const filePath = await getStorageFile();
    await fs.writeFile(filePath, `${JSON.stringify(messages, null, 2)}\n`, "utf8");
  } catch (err) {
    console.warn("Unable to persist messages to filesystem (serverless environment):", err);
  }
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
