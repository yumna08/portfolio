import { promises as fs } from "fs";
import path from "path";
import { defaultProfile } from "@/data/profile";
import { portfolioSchema, type PortfolioProfile } from "./portfolio-schema";

const storageDir = path.join(process.cwd(), "folio-data");
const portfolioFile = path.join(storageDir, "portfolio.json");
const ragDir = path.join(storageDir, "rag");

async function ensureStorage() {
  await fs.mkdir(ragDir, { recursive: true });
}

export async function getPortfolio(): Promise<PortfolioProfile> {
  await ensureStorage();

  try {
    const raw = await fs.readFile(portfolioFile, "utf8");
    return portfolioSchema.parse(JSON.parse(raw));
  } catch {
    return defaultProfile;
  }
}

export async function savePortfolio(profile: PortfolioProfile) {
  await ensureStorage();
  await fs.writeFile(portfolioFile, `${JSON.stringify(profile, null, 2)}\n`, "utf8");
  return profile;
}

export async function readRagDocuments() {
  await ensureStorage();
  const entries = await fs.readdir(ragDir, { withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile());

  return Promise.all(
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
}

export async function saveRagDocument(fileName: string, content: string) {
  await ensureStorage();
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storedName = `${Date.now()}-${safeName || "document.txt"}`;
  await fs.writeFile(path.join(ragDir, storedName), content, "utf8");
  return storedName;
}