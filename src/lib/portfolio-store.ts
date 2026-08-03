import { promises as fs } from "fs";
import path from "path";
import { defaultProfile } from "@/data/profile";
import { portfolioSchema, type PortfolioProfile } from "./portfolio-schema";

const storageDir = path.join(process.cwd(), "folio-data");
const portfolioFile = path.join(storageDir, "portfolio.json");
const ragDir = path.join(storageDir, "rag");

async function ensureStorage() {
  try {
    await fs.mkdir(ragDir, { recursive: true });
  } catch {
    // ignore filesystem errors on read-only environments
  }
}

export async function getPortfolio(): Promise<PortfolioProfile> {
  try {
    await ensureStorage();
    const raw = await fs.readFile(portfolioFile, "utf8");
    return portfolioSchema.parse(JSON.parse(raw));
  } catch {
    return defaultProfile;
  }
}

export async function savePortfolio(profile: PortfolioProfile) {
  try {
    await ensureStorage();
    await fs.writeFile(portfolioFile, `${JSON.stringify(profile, null, 2)}\n`, "utf8");
  } catch {
    // ignore save errors on read-only environments
  }
  return profile;
}

export async function readRagDocuments() {
  try {
    await ensureStorage();
    const entries = await fs.readdir(ragDir, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile());

    return await Promise.all(
      files.map(async (entry) => {
        const filePath = path.join(ragDir, entry.name);
        const content = await fs.readFile(filePath, "utf8");

        return {
          id: entry.name,
          title: entry.name,
          content,
        };
      }),
    );
  } catch {
    return [];
  }
}

export async function saveRagDocument(fileName: string, content: string) {
  try {
    await ensureStorage();
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storedName = `${Date.now()}-${safeName || "document.txt"}`;
    await fs.writeFile(path.join(ragDir, storedName), content, "utf8");
    return storedName;
  } catch {
    return "document.txt";
  }
}