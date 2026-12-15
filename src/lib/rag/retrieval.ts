import fs from "node:fs/promises";
import path from "node:path";
import {
  embedText,
  embedTextsBatch,
  hashTextForEmbeddingCache,
  isEmbeddingProviderConfigured,
} from "@/lib/embeddings";
import {
  deleteVectorsBySourceId,
  queryVectors,
  readAllStoredVectors,
  readStoredVectorState,
  replaceAllVectors,
  upsertVectors,
  type VectorItem,
} from "@/lib/vector-store";
import { getCmsDocument } from "@/lib/cms-store";
import { getPortfolio, readRagDocuments } from "@/lib/portfolio-store";
import type { PortfolioProfile } from "@/lib/portfolio-schema";
import { isHistoryRecallText } from "./history";
import type { ChatMessage, Chunk, RagChunk } from "./types";

let latestSyncTicket = 0;
let syncIndexLock: Promise<void> = Promise.resolve();

async function withSyncLock<T>(task: () => Promise<T>): Promise<T> {
  const prev = syncIndexLock;
  let release!: () => void;
  syncIndexLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await task();
  } finally {
    release();
  }
}

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "can", "did", "do", "does", "for", "from", "has",
  "have", "her", "his", "how", "i", "in", "is", "it", "me", "of", "on", "or", "she", "tell",
  "that", "the", "this", "to", "was", "what", "where", "which", "who", "with", "you", "your",
]);

/**
 * Bilingual concept expansions so non-English queries (especially Amharic, Afaan Oromoo,
 * Tigrinya, Arabic, Spanish, French, German, Chinese) retrieve English portfolio chunks reliably.
 */
const MULTILINGUAL_EXPANSIONS: Array<{ pattern: RegExp; expansions: string[] }> = [
  { pattern: /ክህሎት|ክህሎቶች|ሙያ|dandeettii|ክእለት|مهارات|habilidades|compétences|fähigkeiten|技能/u, expansions: ["skills", "stack", "technologies", "technical"] },
  { pattern: /ፕሮጀክት|ፕሮጀክቶች|ስራዎች|piroojekt|ፕሮጀክታት|مشاريع|proyectos|projets|projekte|项目/u, expansions: ["project", "projects", "demo", "github"] },
  { pattern: /ትምህርት|ዩኒቨርሲቲ|ዲግሪ|ኮሌጅ|barnoota|ትምህርቲ|تعليم|جامعة|educación|université|studium|教育|学历/u, expansions: ["education", "university", "astu", "degree", "software", "engineering"] },
  { pattern: /ልምድ|ስራ|ኢንተርን|ቀጣሪ|muuxannoo|ስራሕ|خبرة|عمل|experiencia|expérience|erfahrung|工作|经历/u, expansions: ["experience", "work", "internship", "insa", "tracker", "backend", "developer"] },
  { pattern: /ማስተዋል/u, expansions: ["mastewal", "rag", "langchain"] },
  { pattern: /ጽናት/u, expansions: ["tsinat", "mental", "health"] },
  { pattern: /ጉርሻ/u, expansions: ["gursha", "diaries"] },
  { pattern: /ኮቲ/u, expansions: ["koti", "catering"] },
  { pattern: /አድራሻ|ኢሜይል|ቴሌግራም|ማግኘት|ስልክ|qunnam|ኢሜይል|تواصل|بريد|contacto|contact|kontakt|联系/u, expansions: ["contact", "email", "telegram", "linkedin", "github", "available"] },
  { pattern: /ሽልማት|ሃካቶን|ውድድር|badhaasa|ሽልማት|جائزة|هاكاثون|premio|prix|auszeichnung|奖项|黑客松/u, expansions: ["achievement", "achievements", "hackathon", "award", "astu"] },
  { pattern: /ሰርተፊኬት|ማረጋገጫ|شهادة|certificado|certificat|zertifikat|证书/u, expansions: ["certification", "certifications", "credential"] },
  { pattern: /ፍሪላንስ|freelance/iu, expansions: ["freelance", "available", "contact"] },
  { pattern: /ሶፍትዌር/u, expansions: ["software"] },
  { pattern: /ኢንጂነሪንግ/u, expansions: ["engineering"] },
  { pattern: /ሲሃም|sihaam|سهام/iu, expansions: ["siham", "yimam"] },
  { pattern: /ማን|ታሪክ/u, expansions: ["profile", "bio"] },
  { pattern: /ሊንክ|ድረ-ገጽ|liinkii|enlace|lien|رابط|链接/u, expansions: ["url", "link", "github", "live", "demo"] },
];

function extractTitle(md: string) {
  const m = md.match(/^#\s+(.+)$/m);
  return m ? m[1].trim() : undefined;
}

function findKnowledgePath() {
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "knowledge");
}

async function listMarkdownFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  try {
    const items = await fs.readdir(/*turbopackIgnore: true*/ dir, { withFileTypes: true });
    for (const it of items) {
      const p = path.join(/*turbopackIgnore: true*/ dir, it.name);
      if (it.isDirectory()) {
        const child = await listMarkdownFiles(p);
        out.push(...child);
      } else if (it.isFile() && /\.mdx?$/.test(it.name)) {
        out.push(p);
      }
    }
  } catch {
    // directory may not exist
  }
  return out;
}

export function chunkText(text: string, size = 900, overlap = 150): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];

  const chunks: string[] = [];
  let pos = 0;
  while (pos < clean.length) {
    const end = Math.min(clean.length, pos + size);
    const slice = clean.slice(pos, end).trim();
    if (slice) chunks.push(slice);
    if (end >= clean.length) break;
    pos = Math.max(pos + 1, end - overlap);
  }
  return chunks;
}

function splitMarkdownSections(
  md: string,
  size = 900,
  overlap = 150,
): { heading?: string; text: string }[] {
  const sections = md
    .split(/(?=^#{1,3}\s+)/m)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: { heading?: string; text: string }[] = [];

  for (const section of sections) {
    const headingMatch = section.match(/^#{1,3}\s+(.+)$/m);
    const heading = headingMatch ? headingMatch[1].trim() : undefined;
    for (const piece of chunkText(section, size, overlap)) {
      out.push({ heading, text: piece });
    }
  }

  return out;
}

/**
 * Ingest all markdown files from the `knowledge` directory into the vector store.
 */
export async function ingestKnowledge(options?: {
  basePath?: string;
  chunkSize?: number;
  chunkOverlap?: number;
}) {
  const base = options?.basePath || findKnowledgePath();
  const chunkSize = options?.chunkSize ?? 900;
  const chunkOverlap = options?.chunkOverlap ?? 150;

  if (!base) throw new Error("knowledge directory not found");

  const files = await listMarkdownFiles(base);
  const allChunks: Chunk[] = [];

  for (const file of files) {
    const content = await fs.readFile(/*turbopackIgnore: true*/ file, "utf8");
    const rel = path.relative(base, file);
    const docTitle = extractTitle(content) || path.basename(file);
    const category = path.dirname(rel);
    const sections = splitMarkdownSections(content, chunkSize, chunkOverlap);

    sections.forEach((sec, idx) => {
      allChunks.push({
        id: `${rel}::${idx}`,
        text: sec.text,
        metadata: {
          file: rel,
          title: sec.heading ? `${docTitle} — ${sec.heading}` : docTitle,
          category,
          sourceType: "knowledge",
          sourceId: rel,
          contentHash: hashTextForEmbeddingCache(sec.text),
        },
      });
    });
  }

  const batchSize = 32;
  for (let i = 0; i < allChunks.length; i += batchSize) {
    const batch = allChunks.slice(i, i + batchSize);
    const items: VectorItem[] = await Promise.all(
      batch.map(async (c) => {
        const embedding = await embedText(c.text);
        return {
          id: c.id,
          embedding: embedding ?? undefined,
          text: c.text,
          metadata: c.metadata,
          createdAt: new Date().toISOString(),
        };
      }),
    );
    await upsertVectors(items);
  }
}

async function readKnowledgeDirChunks(suppressedTitles: Set<string>): Promise<RagChunk[]> {
  const base = findKnowledgePath();
  const files = await listMarkdownFiles(base);
  const chunks: RagChunk[] = [];

  for (const file of files) {
    try {
      const content = await fs.readFile(/*turbopackIgnore: true*/ file, "utf8");
      const rel = path.relative(base, file);
      const docTitle = extractTitle(content) || path.basename(file, path.extname(file));
      const sections = splitMarkdownSections(content, 900, 150);

      sections.forEach((sec, idx) => {
        const combinedTitle = sec.heading ? `${docTitle} — ${sec.heading}` : docTitle;
        const lowerSection = `${combinedTitle} ${sec.text}`.toLowerCase();
        // Exclude static knowledge chunks that reference an unpublished/hidden CMS entry
        for (const hidden of suppressedTitles) {
          if (hidden.length >= 3 && lowerSection.includes(hidden)) {
            return;
          }
        }
        chunks.push({
          id: `knowledge-${rel}::${idx}`,
          title: combinedTitle,
          content: sec.text,
          sourceType: "knowledge",
          sourceId: rel,
        });
      });
    } catch {
      // ignore read errors
    }
  }
  return chunks;
}

function buildPortfolioChunks(profile: PortfolioProfile): RagChunk[] {
  const skillByCategory = new Map<string, string[]>();
  for (const item of profile.skillItems ?? []) {
    if (item.visible === false) continue;
    const list = skillByCategory.get(item.category) ?? [];
    list.push(item.proficiency ? `${item.name} (${item.proficiency})` : item.name);
    skillByCategory.set(item.category, list);
  }
  const dynamicSkillsText =
    skillByCategory.size > 0
      ? Array.from(skillByCategory.entries())
          .map(([category, items]) => `${category}: ${items.join(", ")}.`)
          .join(" ")
      : profile.skills.length > 0
        ? `Skills: ${profile.skills.join(", ")}.`
        : "No public technical skills currently listed.";

  const educationEntries = (profile.educationItems ?? []).filter((e) => e.visible !== false);
  const educationText =
    educationEntries.length > 0
      ? educationEntries
          .map(
            (e) =>
              `${e.degree}${e.fieldOfStudy ? ` (${e.fieldOfStudy})` : ""} at ${e.institution} (${e.startDate}${e.endDate ? ` – ${e.endDate}` : ""}).${e.description ? ` ${e.description}` : ""}`,
          )
          .join(" ")
      : `${profile.education.title} at ${profile.education.school}, ${profile.education.period}.`;

  const achievementText = (profile.achievements ?? [])
    .filter((a) => a.status !== "draft" && a.visible !== false)
    .map((a) => `${a.title}${a.issuer ? ` (${a.issuer}, ${a.date})` : ""}: ${a.description}`)
    .join(" ");

  const certificationChunks: RagChunk[] = (profile.certifications ?? [])
    .filter((c) => c.status !== "draft" && c.visible !== false)
    .map((cert) => ({
      id: `certification-${cert.id}`,
      title: cert.title,
      content: `Certification: ${cert.title} issued by ${cert.issuer}${cert.date ? ` (${cert.date})` : ""}. ${cert.description}${cert.url ? ` Credential URL: ${cert.url}` : ""}`,
      sourceType: "portfolio",
      sourceId: `cms-cert-${cert.id}`,
    }));

  return [
    {
      id: "profile",
      title: "Profile Summary & Bio",
      content: `${profile.name} is a ${profile.role} based in ${profile.city}. ${profile.tagline} ${profile.bio} Approach: ${profile.approach}.${achievementText ? ` Achievements: ${achievementText}` : ""}`,
      sourceType: "portfolio",
      sourceId: "cms-profile",
    },
    {
      id: "contact",
      title: "Contact Information",
      content: `Email: ${profile.email}. Location: ${profile.city}. GitHub: ${profile.links.github}. LinkedIn: ${profile.links.linkedin}. Telegram: ${profile.links.telegram}.${profile.links.website ? ` Website: ${profile.links.website}.` : ""}${profile.availability ? ` Availability: ${profile.availability}.` : ""}`,
      sourceType: "portfolio",
      sourceId: "cms-contact",
    },
    {
      id: "skills",
      title: "Technical Skills & Stack",
      content: `Technical Skills & Stack: ${dynamicSkillsText}`,
      sourceType: "portfolio",
      sourceId: "cms-skills",
    },
    {
      id: "education",
      title: "Education & University",
      content: educationText,
      sourceType: "portfolio",
      sourceId: "cms-education",
    },
    ...profile.projects.map((project) => ({
      id: `project-${project.id}`,
      title: project.title,
      content: `${project.title}${project.category ? ` (${project.category})` : ""}: ${project.description} Tags: ${project.tags.join(", ")}. Live Demo URL: ${project.liveUrl || "Not publicly available"}. GitHub Repository URL: ${project.githubUrl || "Not publicly available"}.`,
      sourceType: "portfolio" as const,
      sourceId: `cms-project-${project.id}`,
    })),
    ...profile.experience.map((job) => ({
      id: `experience-${job.id ?? job.role}`,
      title: `${job.role} at ${job.company}`,
      content: `${job.role} at ${job.company}. Position Type: ${job.type}. Period: ${job.period}. Location: ${job.location}. Responsibilities: ${job.description}${job.responsibilities?.length ? ` ${job.responsibilities.join("; ")}` : ""}`,
      sourceType: "portfolio" as const,
      sourceId: `cms-exp-${job.id ?? job.role}`,
    })),
    ...certificationChunks,
  ];
}

async function buildUploadedDocChunks(): Promise<RagChunk[]> {
  const docs = await readRagDocuments();
  const chunks: RagChunk[] = [];
  for (const doc of docs) {
    const pieces = chunkText(doc.content, 900, 150);
    pieces.forEach((piece, idx) => {
      chunks.push({
        id: `uploaded-${doc.id}::${idx}`,
        title: doc.title,
        content: piece,
        sourceType: "uploaded",
        sourceId: doc.id,
      });
    });
  }
  return chunks;
}

async function collectSuppressedTitles(): Promise<Set<string>> {
  const suppressed = new Set<string>();
  try {
    const doc = await getCmsDocument();
    for (const p of doc.published.projects) {
      if (p.status === "draft" || p.visible === false) {
        suppressed.add(p.title.toLowerCase().trim());
      }
    }
    for (const e of doc.published.experience) {
      if (e.status === "draft" || e.visible === false) {
        suppressed.add(e.company.toLowerCase().trim());
      }
    }
    for (const c of doc.published.certifications ?? []) {
      if (c.status === "draft" || c.visible === false) {
        suppressed.add(c.title.toLowerCase().trim());
      }
    }
    for (const a of doc.published.achievements ?? []) {
      if (a.status === "draft" || a.visible === false) {
        suppressed.add(a.title.toLowerCase().trim());
      }
    }
  } catch {
    // ignore
  }
  return suppressed;
}

export async function buildPublishedCorpusChunks(): Promise<RagChunk[]> {
  const [profile, uploadedChunks, suppressedTitles] = await Promise.all([
    getPortfolio(),
    buildUploadedDocChunks(),
    collectSuppressedTitles(),
  ]);
  const knowledgeChunks = await readKnowledgeDirChunks(suppressedTitles);
  return [...buildPortfolioChunks(profile), ...uploadedChunks, ...knowledgeChunks];
}

/**
 * Synchronizes the persistent vector store with the current published portfolio,
 * static knowledge files, and uploaded RAG documents. Reuses existing embeddings
 * for unchanged chunks, removes stale/deleted/unpublished chunks, and aborts
 * superseded runs before committing so concurrent updates cannot clobber newer state.
 */
export async function syncRagIndex(options?: { forceReembed?: boolean }): Promise<{
  totalChunks: number;
  embeddedChunks: number;
  indexVersion: number;
  superseded: boolean;
}> {
  const myTicket = ++latestSyncTicket;
  const initialState = await readStoredVectorState();
  const chunks = await buildPublishedCorpusChunks();

  if (myTicket !== latestSyncTicket) {
    return {
      totalChunks: 0,
      embeddedChunks: 0,
      indexVersion: initialState.indexVersion,
      superseded: true,
    };
  }

  const existingById = new Map(initialState.items.map((item) => [item.id, item]));
  const embedEnabled = isEmbeddingProviderConfigured();
  const now = new Date().toISOString();

  const pendingIndices: number[] = [];
  const pendingTexts: string[] = [];
  const hashes: string[] = [];
  const cachedEmbeddings: (number[] | undefined)[] = new Array(chunks.length).fill(undefined);

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const textToIndex = `${chunk.title}\n${chunk.content}`;
    const contentHash = hashTextForEmbeddingCache(textToIndex);
    hashes.push(contentHash);
    const prev = existingById.get(chunk.id);

    const reusable =
      !options?.forceReembed &&
      prev?.metadata?.contentHash === contentHash &&
      Array.isArray(prev.embedding) &&
      prev.embedding.length > 0
        ? prev.embedding
        : undefined;

    if (reusable) {
      cachedEmbeddings[i] = reusable;
    } else if (embedEnabled) {
      pendingIndices.push(i);
      pendingTexts.push(textToIndex);
    }
  }

  if (pendingTexts.length > 0) {
    const generatedBatch = await embedTextsBatch(pendingTexts);
    for (let j = 0; j < pendingIndices.length; j++) {
      const vec = generatedBatch[j];
      if (vec && vec.length > 0) {
        cachedEmbeddings[pendingIndices[j]] = vec;
      }
    }
  }

  return withSyncLock(async () => {
    const currentState = await readStoredVectorState();
    // Abort stale write if a newer sync request arrived or an external instance committed a newer version
    if (myTicket !== latestSyncTicket || currentState.indexVersion !== initialState.indexVersion) {
      return {
        totalChunks: 0,
        embeddedChunks: 0,
        indexVersion: currentState.indexVersion,
        superseded: true,
      };
    }

    let embeddedCount = 0;
    const nextItems: VectorItem[] = chunks.map((chunk, i) => {
      const embedding = cachedEmbeddings[i];
      if (embedding && embedding.length > 0) embeddedCount++;
      const prev = existingById.get(chunk.id);
      return {
        id: chunk.id,
        embedding,
        text: chunk.content,
        metadata: {
          file: chunk.sourceId ?? chunk.id,
          title: chunk.title,
          category: chunk.sourceType ?? "portfolio",
          sourceType: chunk.sourceType,
          sourceId: chunk.sourceId,
          contentHash: hashes[i],
        },
        createdAt: prev?.createdAt ?? now,
      };
    });

    const committed = await replaceAllVectors(nextItems, {
      expectedVersion: currentState.indexVersion,
    });
    return {
      totalChunks: nextItems.length,
      embeddedChunks: embeddedCount,
      indexVersion: committed.indexVersion,
      superseded: false,
    };
  });
}

export async function removeDocumentFromRagIndex(sourceId: string): Promise<void> {
  await deleteVectorsBySourceId(sourceId);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#.]+/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word));
}

export function expandMultilingualTokens(query: string): string[] {
  const baseTokens = tokenize(query);
  const extra: string[] = [];

  for (const rule of MULTILINGUAL_EXPANSIONS) {
    if (rule.pattern.test(query)) {
      extra.push(...rule.expansions);
    }
  }

  return Array.from(new Set([...baseTokens, ...extra]));
}

function scoreChunkLexically(questionTokens: string[], chunk: RagChunk): number {
  if (questionTokens.length === 0) return 0;

  const titleTokens = tokenize(chunk.title);
  const bodyTokens = tokenize(chunk.content);

  const titleCounts = new Map<string, number>();
  const bodyCounts = new Map<string, number>();

  for (const t of titleTokens) titleCounts.set(t, (titleCounts.get(t) || 0) + 1);
  for (const t of bodyTokens) bodyCounts.set(t, (bodyCounts.get(t) || 0) + 1);

  let rawScore = 0;
  for (const token of questionTokens) {
    const titleTf = titleCounts.get(token) || 0;
    const bodyTf = bodyCounts.get(token) || 0;
    if (titleTf > 0 || bodyTf > 0) {
      rawScore +=
        (titleTf > 0 ? 3.5 * (1 + Math.log(titleTf)) : 0) +
        (bodyTf > 0 ? 1.0 + Math.log(bodyTf) : 0);
      continue;
    }

    const titlePartial = titleTokens.some(
      (word) =>
        word.length >= 3 && token.length >= 3 && (word.includes(token) || token.includes(word)),
    );
    const bodyPartial = bodyTokens.some(
      (word) =>
        word.length >= 3 && token.length >= 3 && (word.includes(token) || token.includes(word)),
    );
    if (titlePartial) rawScore += 0.8;
    else if (bodyPartial) rawScore += 0.35;
  }

  if (rawScore <= 0) return 0;
  const sourceWeight =
    chunk.sourceType === "portfolio" ? 1.15 : chunk.sourceType === "uploaded" ? 1.1 : 1.0;
  return rawScore * sourceWeight;
}

export async function retrievePortfolioContext(
  question: string,
  limit = 5,
  history: ChatMessage[] = [],
): Promise<RagChunk[]> {
  let searchTarget = question;
  const isEllipticalOrFollowUp =
    /^(yes|yeah|sure|tell me more|more|explain (it|that|this|more)?|in [a-z]+|በ[አ-የ]+|link|demo|github|repo|url|ዝርዝር|አዎ|ንገረኝ|نعم|oui|sí|si|ja)/i.test(
      question.trim(),
    ) ||
    /(explain|translate|tell me).*in\s+(amharic|oromo|tigrinya|arabic|spanish|french|german|chinese|english)/i.test(
      question,
    ) ||
    /በ(አማርኛ|ኦሮምኛ|ትግርኛ|ዓረብኛ|እንግሊዝኛ)/i.test(question);

  if (isEllipticalOrFollowUp && history.length > 0) {
    const lastRelevant = [...history]
      .reverse()
      .find((m) => m.content && m.content.length > 15 && !isHistoryRecallText(m.content));
    if (lastRelevant) {
      searchTarget = `${question} ${lastRelevant.content.slice(0, 300)}`;
    }
  }

  const chunks = await buildPublishedCorpusChunks();
  const questionTokens = expandMultilingualTokens(searchTarget);

  if (questionTokens.length === 0) {
    return [];
  }

  const lexicalScores = chunks.map((chunk) => scoreChunkLexically(questionTokens, chunk));
  const maxLexical = Math.max(0, ...lexicalScores);

  // Hybrid semantic scoring ONLY against pre-indexed stored vectors (never trigger indexing here)
  const semanticScoreMap = new Map<string, number>();
  if (isEmbeddingProviderConfigured()) {
    const stored = await readAllStoredVectors();
    const hasPreIndexedEmbeddings = stored.some(
      (item) => Array.isArray(item.embedding) && item.embedding.length > 0,
    );
    if (hasPreIndexedEmbeddings) {
      const queryEmbedding = await embedText(searchTarget);
      if (queryEmbedding) {
        const hits = await queryVectors(queryEmbedding, Math.max(limit * 3, 12));
        const liveIds = new Set(chunks.map((c) => c.id));
        for (const hit of hits) {
          if (liveIds.has(hit.id) && hit.score > 0.25) {
            semanticScoreMap.set(hit.id, hit.score);
          }
        }
      }
    }
  }

  const useHybrid = semanticScoreMap.size > 0;
  const maxSemantic = useHybrid ? Math.max(0.0001, ...semanticScoreMap.values()) : 1;

  const ranked = chunks
    .map((chunk, idx) => {
      const lexRaw = lexicalScores[idx];
      const semRaw = semanticScoreMap.get(chunk.id) ?? 0;
      const lexNorm = maxLexical > 0 ? lexRaw / maxLexical : 0;
      const semNorm = useHybrid ? semRaw / maxSemantic : 0;

      const combined = useHybrid ? 0.55 * semNorm + 0.45 * lexNorm : lexRaw;
      return {
        chunk: { ...chunk, score: Number(combined.toFixed(4)) },
        rawLex: lexRaw,
        rawSem: semRaw,
        combined,
      };
    })
    .filter((item) => item.rawLex > 0 || item.rawSem >= 0.45)
    .sort((a, b) => b.combined - a.combined);

  return ranked.slice(0, limit).map((item) => item.chunk);
}
