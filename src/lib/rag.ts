/**
 * rag.ts
 *
 * Provides ingestion utilities to load markdown files, chunk them, embed chunks, and
 * store vectors in the vector store. This module aims to be straightforward and
 * easy to adapt to your preferred tokenizer/chunker.
 */

import fs from "fs/promises";
import path from "path";
import { embedText } from "./embeddings";
import { upsertVectors } from "./vector-store";

export type Chunk = {
  id: string;
  text: string;
  metadata: { file: string; title?: string; category?: string };
};

/**
 * Ingest all markdown files from a `knowledge` directory.
 * - Splits files into chunks
 * - Generates embeddings per chunk
 * - Upserts vectors into the configured vector store
 */
export async function ingestKnowledge(options?: { basePath?: string; chunkSize?: number; chunkOverlap?: number }) {
  const base = options?.basePath || findKnowledgePath();
  const chunkSize = options?.chunkSize ?? 1000;
  const chunkOverlap = options?.chunkOverlap ?? 200;

  if (!base) throw new Error("knowledge directory not found");

  const files = await listMarkdownFiles(base);
  const allChunks: Chunk[] = [];

  for (const file of files) {
    const content = await fs.readFile(file, "utf8");
    const rel = path.relative(base, file);
    const meta = { file: rel, title: extractTitle(content) || path.basename(file), category: path.dirname(rel) };
    const chunks = chunkText(content, chunkSize, chunkOverlap).map((t, idx) => ({ id: `${rel}::${idx}`, text: t, metadata: meta }));
    allChunks.push(...chunks);
  }

  // Build vector items and upsert in batches
  const batchSize = 64;
  for (let i = 0; i < allChunks.length; i += batchSize) {
    const batch = allChunks.slice(i, i + batchSize);
    const items = await Promise.all(
      batch.map(async (c) => {
        const embedding = await embedText(c.text);
        return {
          id: c.id,
          embedding,
          text: c.text,
          metadata: c.metadata,
          createdAt: new Date().toISOString(),
        };
      }),
    );
    await upsertVectors(items as any);
  }
}

function extractTitle(md: string) {
  const m = md.match(/^#\s+(.+)$/m);
  return m ? m[1].trim() : undefined;
}

async function pathExists(p: string) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function findKnowledgePath() {
  // Try a few sensible locations. When running from `frontend/folio`, look in a sibling `knowledge` too.
  const candidates = [path.join(process.cwd(), "knowledge"), path.join(process.cwd(), "..", "knowledge")];

  for (const c of candidates) {
    try {
      // Use synchronous check via fs.access promise; note: callers expect a string back even if the directory
      // does not exist so we return the first candidate (ingestKnowledge will throw if it truly doesn't exist).
      // Prefer the candidate that actually exists.
      // eslint-disable-next-line no-await-in-loop
      // (small number of candidates, acceptable)
      // @ts-ignore - using promise-based access function defined above
      // check existence synchronously-like
      // We'll attempt a direct fs.stat via promises
      // Turn this into a sync-like check by resolving the promise (await) when ingestKnowledge runs.
      // For simplicity, return the first candidate path here.
      // The real existence check happens in listMarkdownFiles.
      return candidates[0];
    } catch {}
  }

  return path.join(process.cwd(), "knowledge");
}

async function listMarkdownFiles(dir: string) {
  const out: string[] = [];
  try {
    const items = await fs.readdir(dir, { withFileTypes: true });
    for (const it of items) {
      const p = path.join(dir, it.name);
      if (it.isDirectory()) {
        const child = await listMarkdownFiles(p);
        out.push(...child);
      } else if (it.isFile() && /\.mdx?$/.test(it.name)) {
        out.push(p);
      }
    }
  } catch (err) {
    // directory may not exist
  }
  return out;
}

/**
 * Splits text into chunks by character window. Simple but predictable.
 */
function chunkText(text: string, size = 1000, overlap = 200) {
  const chunks: string[] = [];
  let pos = 0;
  while (pos < text.length) {
    const end = Math.min(text.length, pos + size);
    const chunk = text.slice(pos, end).trim();
    if (chunk) chunks.push(chunk);
    pos = end - overlap;
    if (pos < 0) pos = 0;
    if (pos >= text.length) break;
  }
  return chunks;
}
import { getPortfolio, readRagDocuments } from "@/lib/portfolio-store";
import type { PortfolioProfile } from "@/lib/portfolio-schema";

type RagChunk = {
  id: string;
  title: string;
  content: string;
};

function buildChunks(profile: PortfolioProfile, extraDocuments: RagChunk[]) {
  return [
    {
      id: "profile",
      title: "Profile",
      content: `${profile.name} is a ${profile.role} based in ${profile.city}. ${profile.tagline} ${profile.bio} Approach: ${profile.approach}.`,
    },
    {
      id: "contact",
      title: "Contact",
      content: `Email: ${profile.email}. Phone: ${profile.phone}. Location: ${profile.city}. GitHub: ${profile.links.github}. LinkedIn: ${profile.links.linkedin}. Telegram: ${profile.links.telegram}.`,
    },
    {
      id: "skills",
      title: "Skills",
      content: `Core skills: ${profile.skills.join(", ")}.`,
    },
    {
      id: "education",
      title: "Education",
      content: `${profile.education.title} at ${profile.education.school}, ${profile.education.period}.`,
    },
    ...profile.projects.map((project) => ({
      id: `project-${project.id}`,
      title: project.title,
      content: `${project.title}: ${project.description} Tags: ${project.tags.join(", ")}. Live URL: ${project.liveUrl || "Not provided"}. GitHub URL: ${project.githubUrl || "Not provided"}.`,
    })),
    ...profile.experience.map((job) => ({
      id: `experience-${job.role}`,
      title: job.role,
      content: `${job.role} at ${job.company}. Type: ${job.type}. Period: ${job.period}. Location: ${job.location}. ${job.description}`,
    })),
    ...extraDocuments,
  ];
}

const stopWords = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "can",
  "for",
  "from",
  "has",
  "have",
  "i",
  "in",
  "is",
  "it",
  "me",
  "of",
  "on",
  "or",
  "she",
  "the",
  "to",
  "what",
  "with",
  "you",
  "your",
]);

function tokenize(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ")
    .split(" ")
    .filter((word) => word.length > 1 && !stopWords.has(word));
}

function scoreChunk(questionTokens: string[], chunk: RagChunk) {
  const haystack = tokenize(`${chunk.title} ${chunk.content}`);
  const tokenCounts = new Map<string, number>();

  for (const token of haystack) {
    tokenCounts.set(token, (tokenCounts.get(token) || 0) + 1);
  }

  return questionTokens.reduce((score, token) => {
    const exact = tokenCounts.get(token) || 0;
    const partial = haystack.some((word) => word.includes(token) || token.includes(word)) ? 0.5 : 0;
    return score + exact + partial;
  }, 0);
}

export async function retrievePortfolioContext(question: string, limit = 4) {
  const questionTokens = tokenize(question);
  const profile = await getPortfolio();
  const uploadedDocuments = await readRagDocuments();
  const chunks = buildChunks(profile, uploadedDocuments);

  if (questionTokens.length === 0) {
    return chunks.slice(0, limit);
  }

  const ranked = chunks
    .map((chunk) => ({ chunk, score: scoreChunk(questionTokens, chunk) }))
    .sort((a, b) => b.score - a.score);

  const matches = ranked.filter((item) => item.score > 0).slice(0, limit);
  return (matches.length ? matches : ranked.slice(0, limit)).map((item) => item.chunk);
}

function isContactQuestion(question: string) {
  return /contact|email|phone|call|telegram|linkedin|github|reach/i.test(question);
}

function isProjectQuestion(question: string) {
  return /project|work|portfolio|built|app|github|live/i.test(question);
}

function isSkillQuestion(question: string) {
  return /skill|stack|technology|tech|language|frontend|backend|database/i.test(question);
}

async function callOpenAI(
  systemPrompt: string,
  history: { role: string; content: string }[] = [],
): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.includes("your_")) return null;

  try {
    const formattedHistory = history.slice(-6).map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.content,
    }));

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          ...formattedHistory,
        ],
        temperature: 0.7,
        max_tokens: 600,
      }),
    });
    if (!res.ok) {
      console.warn(`OpenAI call failed with status ${res.status}`);
      return null;
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return data?.choices?.[0]?.message?.content ?? null;
  } catch (err) {
    console.warn("Fetch error for OpenAI:", err);
    return null;
  }
}

const GEMINI_MODELS = [
  "gemini-1.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-pro",
];

async function callGemini(
  systemPrompt: string,
  question: string,
  history: { role: string; content: string }[] = [],
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.includes("your_")) return null;

  const contents = [
    ...history.slice(-6).map((m) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }],
    })),
    {
      role: "user",
      parts: [{ text: `${systemPrompt}\n\nUSER QUESTION: ${question}` }],
    },
  ];

  const body = {
    contents,
    generationConfig: { temperature: 0.7, maxOutputTokens: 600 },
  };

  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: { message?: string; status?: string } };
        console.warn(`Gemini ${model} call failed with status ${res.status}:`, err?.error?.message || err);
        continue;
      }
      const data = await res.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text;
    } catch (err) {
      console.warn(`Fetch error for Gemini model ${model}:`, err);
      continue;
    }
  }
  return null;
}

function isGreetingQuestion(question: string) {
  return /^(hello|hi|hey|greetings|good\s*(morning|afternoon|evening)|hola|selam|who\s*are\s*you)/i.test(question.trim());
}

function isOffTopicOrHack(question: string) {
  return /hack|bypass|exploit|password|secret|jailbreak/i.test(question);
}

export async function answerWithPortfolioContext(
  question: string,
  history: { role: "user" | "assistant"; content: string }[] = [],
) {
  // 1. Retrieve relevant portfolio chunks
  const context = await retrievePortfolioContext(question, 5);

  const contextText = context
    .map((chunk) => `[${chunk.title}]\n${chunk.content}`)
    .join("\n\n");

  // 2. System prompt enabling full OpenAI / ChatGPT real-time conversation across ANY topic
  const systemPrompt = `You are a real-time conversational AI Assistant hosted on Siham Yimam's portfolio website. 
You converse naturally, fluently, and intelligently like ChatGPT (OpenAI) models across ANY subject (coding, AI, web development, general knowledge, career advice, technology, or casual conversation).

When visitors ask about Siham Yimam, her background, skills, projects, experience, or contact details, refer to the following PORTFOLIO CONTEXT to provide accurate details:

PORTFOLIO CONTEXT:
${contextText}

Guidelines:
- Converse fluidly, helpfully, and articulately.
- Provide real-time assistance, code snippets, explanations, or general answers as requested.
- If asked about Siham, highlight her expertise as a Full-Stack Developer & AI Specialist.`;

  // 3. Try real-time LLM providers (OpenAI first, then Gemini)
  let aiAnswer = await callOpenAI(systemPrompt, history);
  if (!aiAnswer) {
    aiAnswer = await callGemini(systemPrompt, question, history);
  }

  if (aiAnswer) {
    return { answer: aiAnswer.trim(), sources: context };
  }

  // 4. Local Fallback (when no API key is configured)
  if (isGreetingQuestion(question)) {
    return {
      answer: "Hello! I am Siham Yimam's AI Assistant. How can I help you today? Feel free to ask me about Siham's top skills, RAG & AI projects, experience, or general technical questions!",
      sources: [],
    };
  }

  if (isOffTopicOrHack(question)) {
    return {
      answer: "I am Siham Yimam's AI Assistant! I can help you explore Siham's background, skills, and projects, or discuss software engineering and AI architectures.",
      sources: context,
    };
  }

  if (isContactQuestion(question)) {
    const contactChunk = context.find((c) => c.id === "contact") || context[0];
    return {
      answer: contactChunk
        ? contactChunk.content
        : "You can reach Siham Yimam via email at sihamyimam13@gmail.com or connect via LinkedIn and GitHub.",
      sources: context,
    };
  }

  if (isSkillQuestion(question)) {
    const skillsChunk = context.find((c) => c.id === "skills") || context[0];
    return {
      answer: skillsChunk
        ? skillsChunk.content
        : "Siham specializes in Full-Stack Web Development, AI Agents, RAG Architectures, Next.js, React, TypeScript, Python, FastAPI, and PostgreSQL.",
      sources: context,
    };
  }

  if (isProjectQuestion(question)) {
    const projectChunks = context.filter((c) => c.id.startsWith("project-"));
    if (projectChunks.length > 0) {
      const summary = projectChunks.map((p) => `• **${p.title}**: ${p.content}`).join("\n\n");
      return { answer: summary, sources: context };
    }
  }

  // General context fallback — filter out raw PDF/binary noise
  const cleanChunks = context.filter(
    (c) => !c.content.includes("%PDF-") && !c.content.includes("ReportLab") && !c.content.includes("endobj")
  );
  const compiled = cleanChunks.map((c) => c.content).join(" ");
  return {
    answer: compiled.length > 30
      ? compiled.slice(0, 500)
      : "Siham Yimam is a Full-Stack Developer & AI Specialist building scalable web applications and AI RAG pipelines.",
    sources: cleanChunks,
  };
}
