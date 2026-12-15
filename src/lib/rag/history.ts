import type { ChatMessage, HistoryRecallType } from "./types";

export function classifyHistoryRecall(question: string): HistoryRecallType | null {
  const q = question.toLowerCase().trim();

  // First question queries
  if (
    /what\s+(did\s+i\s+ask|was\s+my\s+question).*first|first\s+question|first\s+thing\s+i\s+asked|what\s+did\s+i\s+first\s+ask|who\s+was\s+the\s+first\s+person\s+i\s+asked|መጀመሪያ\s+ምን\s+ጠየቅ|የመጀመሪያ(ው)?\s+ጥያቄ|gaaffii\s+jalqabaa|ቀዳማይ\s+ሕቶ|أول\s+سؤال|ماذا\s+سألتك\s+أول|primera\s+pregunta|première\s+question|premiere\s+question|erste\s+frage|第一个问题|最先问/i.test(
      q,
    )
  ) {
    return "first";
  }

  // Previous / last question queries
  if (
    /what\s+(did\s+i\s+ask|was\s+my\s+question).*(previous|last|just|before)|previous\s+question|last\s+question|what\s+did\s+i\s+just\s+ask|what\s+did\s+i\s+ask\s+previously|ከዚህ\s+በፊት\s+ምን\s+ጠየቅ|ያለፈው\s+ጥያቄ|ቅድም\s+ምን\s+ጠየቅ|gaaffii\s+darbe|ዝሓለፈ\s+ሕቶ|السؤال\s+السابق|ماذا\s+سألتك\s+للتو|última\s+pregunta|pregunta\s+anterior|dernière\s+question|question\s+précédente|vorherige\s+frage|letzte\s+frage|上一个问题|刚才问/i.test(
      q,
    )
  ) {
    return "previous";
  }

  // All prior / earlier questions queries
  if (
    /what\s+did\s+i\s+ask|what\s+have\s+i\s+asked|previous\s+questions|prior\s+questions|earlier\s+questions|summarize.*(questions|conversation)|ቀደም\s+ሲል\s+ምን\s+ጠየቅ|ምን\s+ጠየቅኩ|የጠየቅኩት|ማጠቃለያ|ماذا\s+سألتك|que\s+te\s+pregunt|qu'est-ce\s+que\s+j'ai\s+demandé|was\s+habe\s+ich\s+gefragt|我问了什么|问了哪些问题/i.test(
      q,
    )
  ) {
    return "all";
  }

  return null;
}

export function isHistoryRecallText(text: string): boolean {
  if (classifyHistoryRecall(text) !== null) return true;
  return /what\s+did\s+i\s+(just|first|previously|immediately)?\s*ask|previous\s+question|prior\s+question|earlier\s+in\s+our\s+conversation|your\s+(first|previous|last)\s+question\s+was|earlier\s+you\s+asked|you\s+asked\s+earlier|immediately\s+before|መጀመሪያ\s+ምን\s+ጠየቅ|የመጀመሪያው\s+ጥያቄዎ|ያለፈው\s+ጥያቄዎ|ቀደም\s+ሲል|በቀደመው\s+ጥያቄ/i.test(
    text,
  );
}

export function formatHistoryForProvider(history: ChatMessage[], maxTurns = 30): ChatMessage[] {
  const filtered = history.filter((m) => (m.role === "user" || m.role === "assistant") && m.content.trim());
  if (filtered.length <= maxTurns) {
    return filtered;
  }
  // Anchor earliest user turn (index 0 and 1) to ensure first question is never lost,
  // and append the most recent turns.
  return [filtered[0], filtered[1], ...filtered.slice(-(maxTurns - 2))];
}
