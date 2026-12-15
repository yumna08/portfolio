import type { ChatMessage, DetectedLang } from "./types";

const SUPPORTED_CLIENT_LOCALES = new Set<string>([
  "ar",
  "am",
  "om",
  "ti",
  "es",
  "fr",
  "de",
  "zh",
]);

export function detectRequestedLanguage(
  question: string,
  clientLocale?: string,
  history: ChatMessage[] = [],
): DetectedLang {
  const q = question.trim().toLowerCase();

  // 1. Explicit requests for a target language in the message
  if (/amharic|አማርኛ|amharigna/i.test(q)) return "am";
  if (/tigrinya|ትግርኛ|tigrigna/i.test(q)) return "ti";
  if (/oromo|oromiffa|afaan oromoo/i.test(q)) return "om";
  if (/arabic|العربية/i.test(q)) return "ar";
  if (/spanish|español|en español/i.test(q)) return "es";
  if (/french|français|francais|en français/i.test(q)) return "fr";
  if (/german|deutsch|auf deutsch/i.test(q)) return "de";
  if (/chinese|mandarin|中文|用中文/i.test(q)) return "zh";
  if (/english|in english/i.test(q)) return "en";

  // 2. Character Script Detection
  if (/[\u0600-\u06FF]/.test(question)) return "ar";
  if (/[\u4e00-\u9fa5]/.test(question)) return "zh";
  if (/[\u1200-\u137F]/.test(question)) {
    if (/ቀደም|ናይ|ኣብ|እዩ|ዓዲ|ከመይ|እንታይ|ደሊ|ስራሕ/.test(question)) return "ti";
    return "am";
  }

  // 3. Afaan Oromoo vocabulary
  if (/akkam|galatoom|sihaam|harkaa|hojii|barnoota|gabaasa|deeggersa|akkamitti|gaaffii/i.test(q)) {
    return "om";
  }

  // 4. Spanish vocabulary
  if (/hola|quién|cuáles|habilidades|proyectos|experiencia|contacto|disponible|sobre|trabajo|gracias/i.test(q)) {
    return "es";
  }

  // 5. French vocabulary
  if (/bonjour|salut|compétences|projets|expérience|disponible|contact|parle-moi|travail|merci/i.test(q)) {
    return "fr";
  }

  // 6. German vocabulary
  if (/hallo|fähigkeiten|projekte|erfahrung|kontakt|verfügbar|über|arbeit|danke/i.test(q)) {
    return "de";
  }

  // 7. Context preservation: for follow-up turns ("yes", "tell me more", etc.), inherit language from previous turn
  if (
    /^(yes|yeah|sure|tell me more|more|explain that|link|github|demo|what did i ask)/i.test(q) &&
    history.length > 0
  ) {
    for (let i = history.length - 1; i >= 0; i--) {
      const prev = history[i];
      if (prev.role === "user" && prev.content.trim()) {
        const prevLang = detectRequestedLanguage(prev.content);
        if (prevLang !== "en") return prevLang;
      }
    }
  }

  // 8. Client locale fallback
  if (clientLocale && SUPPORTED_CLIENT_LOCALES.has(clientLocale)) {
    return clientLocale as DetectedLang;
  }

  return "en";
}
