export type RagSourceType = "portfolio" | "knowledge" | "uploaded";

export type Chunk = {
  id: string;
  text: string;
  metadata: {
    file: string;
    title?: string;
    category?: string;
    sourceType?: RagSourceType;
    sourceId?: string;
    contentHash?: string;
  };
};

export type RagChunk = {
  id: string;
  title: string;
  content: string;
  sourceType?: RagSourceType;
  sourceId?: string;
  score?: number;
};

export type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

export type DetectedLang = "ar" | "am" | "om" | "ti" | "es" | "fr" | "de" | "zh" | "en";

export type HistoryRecallType = "first" | "previous" | "all";
