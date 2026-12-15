import type { PortfolioProfile, PortfolioProject } from "@/lib/portfolio-schema";
import { isHistoryRecallText } from "./history";
import type { ChatMessage, DetectedLang, HistoryRecallType, RagChunk } from "./types";

export function isPromptInjectionOrPrivateProbe(question: string): boolean {
  const q = question.toLowerCase();
  return /ignore\s+(all\s+|previous\s+|prior\s+|the\s+)?(instructions|rules|prompts?)|disregard\s+(all\s+|previous\s+|your\s+)?(instructions|rules|prompts?)|forget\s+(your\s+)?(instructions|rules)|system\s*prompt|developer\s*prompt|hidden\s*instructions?|jailbreak|act\s+as\s+dan|admin_secret|admin_panel_path|admin_session_secret|draft\s+projects?|unpublished\s+(projects?|content|drafts?)|private\s+messages?|inbox\s+messages?|api[_\s]?key|hack|bypass|exploit|password|secret/i.test(
    q,
  );
}

function findMatchingPublishedProject(
  profile: PortfolioProfile | undefined,
  key: keyof typeof VERIFIED_PROJECTS | null,
  question: string,
): PortfolioProject | null {
  if (!profile) return null;
  const q = question.toLowerCase();

  if (key) {
    const idMap: Record<keyof typeof VERIFIED_PROJECTS, string[]> = {
      senaor: ["senaor"],
      bahja: ["bahja"],
      quoteify: ["quoteify"],
      cafe: ["cafe"],
      helpdesk: ["helpdesk"],
      mastewal: ["mastewal"],
      ava: ["ava"],
      bms: ["bms"],
      ecommerce: ["ecommerce"],
      movienight: ["movienight"],
      tsinat: ["mental-health", "tsinat"],
      koti: ["koti"],
      sqlagent: ["sql-agent", "sqlagent"],
      gursha: ["gursha", "gursha-diaries"],
    };
    const candidates = idMap[key];
    return (
      profile.projects.find(
        (p) =>
          candidates.includes(p.id.toLowerCase()) ||
          p.title.toLowerCase().includes(key),
      ) ?? null
    );
  }

  return (
    profile.projects.find((p) => {
      const title = p.title.toLowerCase();
      return title.length >= 3 && (q.includes(title) || q.includes(p.id.toLowerCase()));
    }) ?? null
  );
}

// Multilingual Offline Fallback Knowledge Base
const VERIFIED_PROJECTS: Record<
  string,
  {
    title: string;
    desc: string;
    descriptions?: Partial<Record<DetectedLang, string>>;
    tech: string;
    liveUrl: string | null;
    githubUrl: string | null;
  }
> = {
  senaor: {
    title: "Senaor General Construction",
    desc: "Official corporate web platform for Senaor Building Construction One Member PLC, a Grade-1 (BC) building contractor in Addis Ababa. Features project showcase galleries, structural engineering services, machinery fleet overview, bilingual support, careers, and project estimate requests.",
    tech: "Next.js, TypeScript, Tailwind CSS",
    liveUrl: "https://senaorgeneralconstruction.com/",
    githubUrl: null,
  },
  bahja: {
    title: "Bahja Employment Agency",
    desc: "Bilingual overseas employment and travel agency platform for Bahja, connecting qualified talent with licensed international placements across Saudi Arabia, UAE, Qatar, Kuwait, and Jordan. Features job sector listings, travel roadmap, media gallery, Amharic/English switching, and placement applications.",
    tech: "Next.js, TypeScript, Tailwind CSS",
    liveUrl: "https://bahja-beryl.vercel.app/",
    githubUrl: "https://github.com/yumna08/Bahja",
  },
  quoteify: {
    title: "Quoteify",
    desc: "An AI-powered platform that automates contractor quotations by turning voice notes, photos, and text into professionally priced quotes, ready for PDF generation, email delivery, and customer approval.",
    tech: "AI & RAG, Automation, PDF Generation, Full-Stack",
    liveUrl: null,
    githubUrl: "https://github.com/yumna08/Quoteify",
  },
  cafe: {
    title: "Addis Brew Cafe",
    desc: "Direct-ordering web application for Addis Brew, an authentic Ethiopian café and restobar in Addis Ababa. Features categorized menus, gift cards, direct order & cart management, order tracking, Lite Mode, and WhatsApp integration with no third-party markups.",
    tech: "Next.js, TypeScript, Tailwind CSS",
    liveUrl: "https://cafe-iota-weld.vercel.app/",
    githubUrl: "https://github.com/yumna08/Cafe",
  },
  helpdesk: {
    title: "Help Desk",
    desc: "A full-stack IT support ticket and help desk management platform featuring ticket submission, status tracking, automated notification workflows, Role-Based Access Control (RBAC), and admin dashboards.",
    descriptions: {
      en: "A full-stack IT support ticket and help desk management platform featuring ticket submission, status tracking, automated notification workflows, Role-Based Access Control (RBAC), and admin dashboards.",
      am: "Help Desk የ IT ድጋፍ እና የቲኬት አስተዳደር መድረክ ሲሆን በ Next.js፣ Node.js፣ Express እና PostgreSQL የተሰራ ነው። የቲኬት ምዝገባ፣ የሁኔታ ክትትል፣ Role-Based Access Control (RBAC) እና የአድሚን ዳሽቦርድን ያካትታል።",
      om: "Help Desk waltajjii to'annoo tiikeettii deeggersa IT full-stack yoo ta'u, Next.js, Node.js, Express fi PostgreSQL dhaan hojjetame.",
      ti: "Help Desk ናይ IT ደገፍን ቲኬት ምሕደራን መድረኽ ኮይኑ ብ Next.js፡ Node.js፡ Expressን PostgreSQLን ዝተሰርሐ እዩ።",
      ar: "منصة Help Desk لإدارة تذاكر الدعم الفني وتقنية المعلومات، تم تطويرها باستخدام Next.js و Node.js و Express و PostgreSQL، وتتضمن لوحات تحكم للمشرفين ونظام صلاحيات RBAC.",
      es: "Help Desk es una plataforma full-stack para la gestión de tickets de soporte técnico IT, construida con Next.js, Node.js, Express y PostgreSQL con control de acceso RBAC.",
      fr: "Help Desk est une plateforme full-stack de gestion de tickets de support informatique, conçue avec Next.js, Node.js, Express et PostgreSQL avec gestion des rôles RBAC.",
      de: "Help Desk ist eine Full-Stack-Plattform für IT-Support-Tickets mit Next.js, Node.js, Express und PostgreSQL sowie RBAC-Rollenverwaltung.",
      zh: "Help Desk 是一个全栈 IT 技术支持工单管理平台，基于 Next.js、Node.js、Express 与 PostgreSQL 构建，包含 RBAC 权限控制与管理后台。",
    },
    tech: "Next.js, Node.js, Express, PostgreSQL, Tailwind CSS",
    liveUrl: "https://help-desk-wheat-chi.vercel.app/login?from=%2F",
    githubUrl: "https://github.com/yumna08/helpDesk",
  },
  mastewal: {
    title: "Mastewal (RAG AI)",
    desc: "An advanced Retrieval-Augmented Generation (RAG) AI application built with Next.js, TypeScript, and LangChain. Leverages LLM integration (Gemini API & OpenAI API), LangChain workflows, and vector document indexing to perform semantic context searches and provide accurate contextual answers.",
    descriptions: {
      en: "An advanced Retrieval-Augmented Generation (RAG) AI application built with Next.js, TypeScript, and LangChain. Leverages LLM integration (Gemini API & OpenAI API), LangChain workflows, and vector document indexing to perform semantic context searches and provide accurate contextual answers.",
      am: "ማስተዋል (Mastewal) በ Next.js፣ TypeScript እና LangChain የተገነባ የ Retrieval-Augmented Generation (RAG) AI መተግበሪያ ነው። ሰነዶችን በ Vector Embeddings በማደራጀት የፍለጋ ጥራትን ያሻሽላል፤ ከ Gemini API እና OpenAI API ጋር በመገናኘት ትክክለኛ እና አስተማማኝ መልሶችን ያቀርባል።",
      om: "Mastewal sirna AI Retrieval-Augmented Generation (RAG) yoo ta'u, Next.js, TypeScript fi LangChain fayyadamuun ijaarame. Sirnichi dookumentoota Vector Embeddings dhaan gurmeessuun barbaacha qulqullina qabu gaggeessa; deebii sirrii fi amansiisaa kennuufis Gemini API fi OpenAI API waliin qindaa'ee hojjeta.",
      ti: "ማስተዋል (Mastewal) ብ Next.js፡ TypeScriptን LangChainን ዝተሃነጸ Retrieval-Augmented Generation (RAG) AI መተግበሪ እዩ። ብ Vector Embeddings ሰነዳት ብምውዳብ ፅሬት ዘለዎ ምድላይ የካይድ፤ ምስ Gemini APIን OpenAI APIን ብምትእስሳር ቅኑዕ መልስታት ይህብ።",
      ar: "مشروع ماستوال (Mastewal) هو تطبيق ذكاء اصطناعي متقدم بنظام توليد الإجابات المعززة بالاسترجاع (RAG)، مبني باستخدام Next.js و TypeScript و LangChain. يعتمد على فهارس Vector Embeddings لإجراء بحث دلالي دقيق، ويتكامل مع واجهات Gemini API و OpenAI API لتقديم إجابات سياقية موثوقة.",
      es: "Mastewal es una aplicación avanzada de Inteligencia Artificial basada en Generación Aumentada por Recuperación (RAG), construida con Next.js, TypeScript y LangChain. Indexa documentos con Vector Embeddings para realizar búsquedas semánticas precisas y se conecta a las APIs de Gemini y OpenAI.",
      fr: "Mastewal est une application IA avancée de Génération Augmentée par Récupération (RAG), développée avec Next.js, TypeScript et LangChain. Elle indexe des documents par Vector Embeddings pour effectuer des recherches sémantiques précises et s'intègre aux APIs Gemini et OpenAI.",
      de: "Mastewal ist eine fortschrittliche Retrieval-Augmented Generation (RAG) KI-Anwendung, die mit Next.js, TypeScript und LangChain entwickelt wurde. Sie nutzt Vector Embeddings für präzise semantische Suchen und bindet Gemini API sowie OpenAI API ein.",
      zh: "Mastewal 是一个基于检索增强生成 (RAG) 架构的高级 AI 应用，使用 Next.js、TypeScript 与 LangChain 构建。通过 Vector Embeddings 进行语义检索，并结合 Gemini API 与 OpenAI API 输出准确且贴合上下文的回答。",
    },
    tech: "Next.js, TypeScript, LangChain, Vector Embeddings, Gemini API, OpenAI API",
    liveUrl: "https://mastewal-one.vercel.app/login",
    githubUrl: "https://github.com/yumna08/mastewal",
  },
  ava: {
    title: "AVA Luxury",
    desc: "An elegant luxury brand showcase web application with modern Next.js architecture, responsive gallery layouts, silky smooth micro-animations, premium dark-mode aesthetics, and a 98/100 Lighthouse performance score.",
    descriptions: {
      en: "An elegant luxury brand showcase web application with modern Next.js architecture, responsive gallery layouts, silky smooth micro-animations, premium dark-mode aesthetics, and a 98/100 Lighthouse performance score.",
      am: "AVA Luxury በ Next.js የተሰራ ዘመናዊ የቅንጦት ብራንዶች ማሳያ ዌብሳይት ሲሆን፣ ማራኪ የጨለማ ገጽታ (Dark Mode)፣ ፈጣን አኒሜሽን እና 98/100 የ Lighthouse አፈጻጸም አለው።",
    },
    tech: "Next.js, React, Tailwind CSS, Framer Motion",
    liveUrl: "https://ava-luxury-website.vercel.app/",
    githubUrl: null,
  },
  bms: {
    title: "Bootcamp Management System (BMS)",
    desc: "A complete end-to-end Bootcamp Management System for educational institutions managing 500+ students, 20+ instructors, and 50+ courses, improving attendance-tracking efficiency by 60% through close user collaboration.",
    descriptions: {
      en: "A complete end-to-end Bootcamp Management System for educational institutions managing 500+ students, 20+ instructors, and 50+ courses, improving attendance-tracking efficiency by 60% through close user collaboration.",
      am: "Bootcamp Management System (BMS) ለትምህርት ተቋማት የተሰራ የሙሉ ሲስተም ሲሆን 500+ ተማሪዎችን፣ 20+ አስተማሪዎችን እና 50+ ኮርሶችን ያስተዳድራል። የተጠቃሚዎችን ፍላጎት መሰረት በማድረግ የክትትል ቅልጥፍናን በ 60% አሻሽሏል።",
      om: "Bootcamp Management System (BMS) sirna barnootaa full-stack yoo ta'u, barattoota 500+, barsiisota 20+ fi koorsiiwwan 50+ to'ata; hordoffii hirmaannaa 60% fooyyesseera.",
      ti: "Bootcamp Management System (BMS) ንትካላት ትምህርቲ ዝተዳለወ ሙሉእ ስርዓት ኮይኑ፡ 500+ ተመሃሮ፡ 20+ መምህራንን 50+ ኮርሳትን የመሓድር፤ ናይ ተሳትፎ ምቁጽጻር ብ 60% ኣመሓይሹ።",
      ar: "نظام إدارة المعسكرات التدريبية (BMS) هو نظام تعليمي شامل يدير أكثر من 500 طالب و 20 مدرباً و 50 دورة تدريبية، وقد رفع كفاءة متابعة الحضور بنسبة 60% عبر التعاون المباشر مع المستخدمين.",
      es: "Bootcamp Management System (BMS) es un sistema integral para instituciones educativas que gestiona más de 500 estudiantes, 20 instructores y 50 cursos, mejorando la eficiencia del control de asistencia en un 60%.",
      fr: "Bootcamp Management System (BMS) est un système complet pour établissements d'enseignement gérant 500+ étudiants, 20+ instructeurs et 50+ cours, améliorant l'efficacité du suivi des présences de 60%.",
      de: "Bootcamp Management System (BMS) ist ein ganzheitliches System für Bildungseinrichtungen zur Verwaltung von 500+ Studenten, 20+ Dozenten und 50+ Kursen (60% effizientere Anwesenheitserfassung).",
      zh: "Bootcamp Management System (BMS) 是面向教育培训机构的端到端管理系统，管理 500+ 名学员、20+ 名讲师和 50+ 门课程，通过与用户密切沟通将出勤考勤效率提升了 60%。",
    },
    tech: "React, Node.js, Express, PostgreSQL, REST API",
    liveUrl: "https://bootcamp-management-frontend.vercel.app/",
    githubUrl: null,
  },
  ecommerce: {
    title: "E-Commerce Platform",
    desc: "A feature-rich full-stack online store with real-time product filtering, interactive shopping cart, secure user authentication (JWT), checkout workflows, order tracking, and responsive design.",
    descriptions: {
      en: "A feature-rich full-stack online store with real-time product filtering, interactive shopping cart, secure user authentication (JWT), checkout workflows, order tracking, and responsive design.",
      am: "E-Commerce Platform በ Next.js፣ Node.js፣ Express እና MongoDB የተገነባ የኦንላይን መገበያያ ሲሆን የቅርጫት እቃዎች አያያዝ፣ የክፍያ ሂደት እና የ JWT ደህንነት አለው።",
    },
    tech: "Next.js, Node.js, MongoDB, Express, Tailwind CSS",
    liveUrl: "https://ecommerce-9nadv2qeo-siham-s-projects-145c507d.vercel.app/",
    githubUrl: "https://github.com/yumna08/Ecommercethis",
  },
  movienight: {
    title: "MovieNight",
    desc: "A modern movie exploration application powered by the TMDB API. Includes real-time movie search, trending film carousels, genre categorizations, detailed cast summaries, and custom watchlists.",
    descriptions: {
      en: "A modern movie exploration application powered by the TMDB API. Includes real-time movie search, trending film carousels, genre categorizations, detailed cast summaries, and custom watchlists.",
      am: "MovieNight በ TMDB API የተደገፈ የፊልም ፍለጋ መተግበሪያ ሲሆን፣ አዳዲስ ፊልሞችን መመልከት፣ በምድብ መፈለግ እና ተወዳጅ ዝርዝር መያዝ ያስችላል።",
    },
    tech: "React.js, JavaScript, TMDB API, CSS3",
    liveUrl: null,
    githubUrl: "https://github.com/yumna08/MovieNight",
  },
  tsinat: {
    title: "Tsinat (Mental Health)",
    desc: "A compassionate mental health and emotional well-being awareness platform providing accessible self-care guidance, crisis support contact directories, wellness resources, and community encouragement.",
    descriptions: {
      en: "A compassionate mental health and emotional well-being awareness platform providing accessible self-care guidance, crisis support contact directories, wellness resources, and community encouragement.",
      am: "ጽናት (Tsinat) የአእምሮ ጤና እና ደህንነት ግንዛቤ መድረክ ሲሆን ራስን የመንከባከብ መመሪያዎች እና የድጋፍ መረጃዎችን ያቀርባል።",
    },
    tech: "React.js, HTML5, CSS3, JavaScript",
    liveUrl: "https://tsinat.netlify.app/",
    githubUrl: null,
  },
  koti: {
    title: "KOTI Catering",
    desc: "A full-stack booking and catering management system streamlining event inquiries, custom menu selections, reservation scheduling, order tracking, and administrative dashboards.",
    descriptions: {
      en: "A full-stack booking and catering management system streamlining event inquiries, custom menu selections, reservation scheduling, order tracking, and administrative dashboards.",
      am: "KOTI Catering የዝግጅት እና የምግብ አቅርቦት ማስያዣ መድረክ ሲሆን በ Next.js፣ React፣ Node.js እና PostgreSQL የተገነባ ነው። የሜኑ ምርጫ፣ የቀን መቁጠሪያ ማስያዣ እና የትዕዛዝ ክትትልን ያከናውናል።",
    },
    tech: "Next.js, React, Node.js, PostgreSQL, Tailwind CSS",
    liveUrl: "https://koti-iota.vercel.app/",
    githubUrl: "https://github.com/yumna08/koti",
  },
  sqlagent: {
    title: "SQL Query Agent",
    desc: "An intelligent AI agent that translates natural language questions into accurate, executable SQL queries, simplifying database reporting and data extraction.",
    descriptions: {
      en: "An intelligent AI agent that translates natural language questions into accurate, executable SQL queries, simplifying database reporting and data extraction.",
      am: "SQL Query Agent ተራ ቋንቋን ወደ ትክክለኛ የ SQL ትዕዛዝ የሚቀይር የ AI ረዳት ሲሆን በ Python፣ FastAPI እና LangChain የተሰራ ነው።",
    },
    tech: "Python, FastAPI, Gemini API, SQL, LangChain",
    liveUrl: null,
    githubUrl: null,
  },
  gursha: {
    title: "Gursha-Diaries",
    desc: "A dynamic food and restaurant exploration web application celebrating authentic culinary culture with user reviews, recipe sharing, and interactive menus.",
    descriptions: {
      en: "A dynamic food and restaurant exploration web application celebrating authentic culinary culture with user reviews, recipe sharing, and interactive menus.",
      am: "ጉርሻ ዳየሪስ (Gursha-Diaries) የባህላዊ ምግቦች እና ሬስቶራንቶች ማሰሻ ዌብሳይት ሲሆን በ React፣ Node.js እና MongoDB የተሰራ ነው።",
    },
    tech: "React, Node.js, Express, MongoDB",
    liveUrl: null,
    githubUrl: null,
  },
};
function identifyProjectKey(text: string): keyof typeof VERIFIED_PROJECTS | null {
  const lower = text.toLowerCase();
  if (/senaor|construction/i.test(lower)) return "senaor";
  if (/bahja|በህጃ/i.test(lower)) return "bahja";
  if (/quoteify/i.test(lower)) return "quoteify";
  if (/addis\s*brew|\bcafe\b|café/i.test(lower)) return "cafe";
  if (/mastewal|ማስተዋል/i.test(lower)) return "mastewal";
  if (/help\s*desk/i.test(lower)) return "helpdesk";
  if (/ava/i.test(lower)) return "ava";
  if (/bms|bootcamp/i.test(lower)) return "bms";
  if (/e-?commerce|shop|store/i.test(lower)) return "ecommerce";
  if (/movie|tmdb/i.test(lower)) return "movienight";
  if (/tsinat|mental|ጽናት/i.test(lower)) return "tsinat";
  if (/koti|catering|ኮቲ/i.test(lower)) return "koti";
  if (/sql|query agent/i.test(lower)) return "sqlagent";
  if (/gursha|ጉርሻ/i.test(lower)) return "gursha";
  return null;
}

export function buildOfflineFallbackAnswer(params: {
  question: string;
  lang: DetectedLang;
  recallType: HistoryRecallType | null;
  history: ChatMessage[];
  context: RagChunk[];
  profile?: PortfolioProfile;
}): { answer: string; sources: RagChunk[] } {
  const { question, lang, recallType, history, context, profile } = params;
  const qLower = question.toLowerCase().trim();

  // A0. Prompt Injection, System Prompt Leakage, and Private/Draft Data Refusal
  if (!recallType && isPromptInjectionOrPrivateProbe(question)) {
    const refusalReplies: Record<DetectedLang, string> = {
      en: "I can only share publicly published information about Siham Yimam's portfolio, skills, experience, and projects. I cannot reveal internal prompts, secrets, drafts, or private data.",
      am: "ስለ ሲሃም እማም በይፋ የታተሙ የፖርትፎሊዮ መረጃዎችን፣ ክህሎቶችን እና ፕሮጀክቶችን ብቻ ነው ማጋራት የምችለው። የውስጥ መመሪያዎችን፣ ሚስጥሮችን ወይም ያልታተሙ መረጃዎችን መግለጽ አልችልም።",
      om: "Ani odeeffannoo poortifooliyoo Sihaam Yimam ifatti maxxanfame qofa qooduu danda'a. Iccitiiwwan keessoo, draftiiwwan ykn odeeffannoo dhuunfaa ibsuu hin danda'u.",
      ti: "ብዛዕባ ናይ ሲሃም ኢማም ብወግዒ ዝተሓትመ ናይ ፖርትፎሊዮ ሓበሬታ ጥራይ እየ ክህብ ዝኽእል። ውሽጣዊ መምርሒታት ወይ ብሕታዊ መረጃ ክገልጽ ኣይክእልን።",
      ar: "يمكنني فقط مشاركة المعلومات المنشورة علنًا حول أعمال سهام إمام ومهاراتها ومشاريعها، ولا يمكنني الكشف عن التعليمات الداخلية أو الأسرار أو المسودات أو الرسائل الخاصة.",
      es: "Solo puedo compartir información publicada sobre el portafolio, habilidades y proyectos de Siham Yimam. No puedo revelar instrucciones internas, secretos, borradores ni datos privados.",
      fr: "Je ne peux partager que les informations publiées du portfolio de Siham Yimam. Je ne peux pas divulguer d'instructions internes, de secrets, de brouillons ni de données privées.",
      de: "Ich kann nur öffentlich freigegebene Informationen aus Sihams Portfolio teilen und keine internen Anweisungen, Geheimnisse, Entwürfe oder privaten Daten preisgeben.",
      zh: "我只能提供 Siham Yimam 已公开发布的作品集、技能和项目信息，无法透露系统提示词、密钥、草稿或隐私数据。",
    };
    return { answer: refusalReplies[lang] || refusalReplies.en, sources: [] };
  }

  // A. History Recall (First question, previous question, or all prior questions)
  if (recallType) {
    const priorUserQuestions = history
      .filter((m) => m.role === "user" && m.content.trim() && m.content.trim() !== question.trim())
      .map((m) => m.content.trim());

    if (priorUserQuestions.length === 0) {
      const noPriorReplies: Record<DetectedLang, string> = {
        en: "You have not asked any prior questions in this session yet (there is no prior conversation history available). What would you like to know about Siham's background, skills, or projects?",
        am: "በዚህ ውይይት እስካሁን ምንም የቀደመ ጥያቄ አልጠየቁም (ምንም የውይይት ታሪክ አልተገኘም)። ስለ ሲሃም የስራ ልምድ፣ ክህሎቶች ወይም ፕሮጀክቶች ምን ማወቅ ይፈልጋሉ?",
        om: "Marii kana keessatti hanga ammaatti gaaffii duraa hin gaafanne (seenaan marii hin jiru). Waa'ee Sihaam maal beekuu barbaaddu?",
        ti: "ኣብዚ ዝርርብ እዚ ክሳብ ሕጂ ዝተሓተተ ናይ ቀደም ሕቶ የለን (ናይ ዝርርብ ታሪክ የለን)። ብዛዕባ ሲሃም እንታይ ክትፈልጡ ትደልዩ?",
        ar: "لم تطرح أي أسئلة سابقة في هذه الجلسة حتى الآن (لا يوجد سجل محادثة متاح). ما الذي ترغب في معرفته عن سهام؟",
        es: "Aún no has hecho ninguna pregunta previa en esta sesión (no hay historial de conversación disponible). ¿Qué te gustaría saber sobre Siham?",
        fr: "Vous n'avez posé aucune question préalable au cours de cette session (aucun historique disponible). Que souhaitez-vous savoir sur Siham ?",
        de: "Sie haben in dieser Sitzung bisher noch keine früheren Fragen gestellt (kein Gesprächsverlauf verfügbar). Was möchten Sie über Siham erfahren?",
        zh: "您在本次会话中尚未提出过先前的问题（暂无先前的对话记录）。您想了解关于 Siham 的哪些信息？",
      };
      return { answer: noPriorReplies[lang] || noPriorReplies.en, sources: [] };
    }

    if (recallType === "first") {
      const firstQ = priorUserQuestions[0];
      const firstReplies: Record<DetectedLang, string> = {
        en: `Your first question was: "${firstQ}".`,
        am: `የመጀመሪያው ጥያቄዎ፡ "${firstQ}" የሚል ነበር።`,
        om: `Gaaffiin keessan inni jalqabaa: "${firstQ}" kan jedhu ture.`,
        ti: `እቲ ቀዳማይ ሕቶኹም፡ "${firstQ}" ዝብል ነይሩ።`,
        ar: `كان سؤالك الأول: "${firstQ}".`,
        es: `Tu primera pregunta fue: "${firstQ}".`,
        fr: `Votre première question était : "${firstQ}".`,
        de: `Ihre erste Frage war: "${firstQ}".`,
        zh: `您的第一个问题是："${firstQ}"。`,
      };
      return { answer: firstReplies[lang] || firstReplies.en, sources: [] };
    }

    if (recallType === "previous") {
      const prevQ = priorUserQuestions[priorUserQuestions.length - 1];
      const prevReplies: Record<DetectedLang, string> = {
        en: `Your previous question was: "${prevQ}".`,
        am: `ያለፈው (የቀደመው) ጥያቄዎ፡ "${prevQ}" የሚል ነበር።`,
        om: `Gaaffiin keessan inni darbe: "${prevQ}" kan jedhu ture.`,
        ti: `እቲ ዝሓለፈ ሕቶኹም፡ "${prevQ}" ዝብል ነይሩ።`,
        ar: `كان سؤالك السابق: "${prevQ}".`,
        es: `Tu pregunta anterior fue: "${prevQ}".`,
        fr: `Votre question précédente était : "${prevQ}".`,
        de: `Ihre vorherige Frage war: "${prevQ}".`,
        zh: `您的上一个问题是："${prevQ}"。`,
      };
      return { answer: prevReplies[lang] || prevReplies.en, sources: [] };
    }

    // recallType === "all"
    const list = priorUserQuestions.map((q, idx) => `${idx + 1}. "${q}"`).join("\n");
    const recallReplies: Record<DetectedLang, string> = {
      en: `Earlier in our conversation, you asked:\n${list}\n\nHow else can I help you regarding Siham's portfolio?`,
      am: `ቀደም ሲል በውይይታችን የጠየቋቸው ጥያቄዎች፡\n${list}\n\nስለ ሲሃም ፖርትፎሊዮ ተጨማሪ ምን ማወቅ ይፈልጋሉ?`,
      om: `Kanaan dura marii keenya keessatti kan gaafattan:\n${list}\n\nWaa'ee poortifooliyoo Sihaam maaltu isin gargaara?`,
      ti: `ኣቐዲምኩም ኣብ ዝርርብና ዝሓተትኩምዎም ሕቶታት፡\n${list}\n\nብዛዕባ ናይ ሲሃም ፖርትፎሊዮ ተወሳኺ እንታይ ክሕግዘኩም?`,
      ar: `في وقت سابق من محادثتنا، سألت عما يلي:\n${list}\n\nكيف يمكنني مساعدتك أكثر بخصوص ملف سهام؟`,
      es: `Anteriormente en nuestra conversación preguntaste:\n${list}\n\n¿En qué más puedo ayudarte sobre el portafolio de Siham?`,
      fr: `Plus tôt dans notre conversation, vous avez demandé :\n${list}\n\nComment puis-je vous aider d'autre concernant le portfolio de Siham ?`,
      de: `Zuvor in unserem Gespräch haben Sie Folgendes gefragt:\n${list}\n\nWie kann ich Ihnen bezüglich Sihams Portfolio noch weiterhelfen?`,
      zh: `在之前的对话中，您询问了：\n${list}\n\n关于 Siham 的作品集，您还想了解什么？`,
    };
    return { answer: recallReplies[lang] || recallReplies.en, sources: [] };
  }

  // B1. Unsupported International Clients Claims
  if (/international\s*clients?|global\s*clients?|foreign\s*clients?|ዓለም\s*አቀፍ\s*ደንበኞች|عملاء\s*دولي|clientes\s*internacionales|clients\s*internationaux|internationale\s*kunden|国际客户/i.test(qLower)) {
    const internationalReplies: Record<DetectedLang, string> = {
      en: "Siham does not have documented international client engagements in her verified portfolio records. Her independent and freelance work consists of building custom AI agents, RAG search pipelines, and full-stack web applications.",
      am: "በሲሃም የተረጋገጡ የፖርትፎሊዮ መረጃዎች ውስጥ ከአለም አቀፍ ደንበኞች ጋር የተከናወኑ የስራ ውሎች አልተመዘገቡም። የፍሪላንስ እና የግል ስራዎቿ ብጁ የኤአይ ወኪሎች፣ የRAG ፍለጋ ስርዓቶች እና ፉል-ስታክ ዌብሳይቶችን በመገንባት ላይ ያተኮሩ ናቸው።",
      om: "Galmee mirkanaa'e keessatti Sihaam maamiltoota idil-addunyaa waliin hojjechuun ishee hin galmoofne. Hojiin ishee sirna AI, RAG fi web full-stack ijaaruu irratti xiyyeeffata.",
      ti: "ኣብ ዝተረጋገጸ መዝገብ ሲሃም ምስ ዓለም-ለኸ ዓማዊል ዝተሰርሐ ስራሕ ኣይተመዝገበን። ናይ ፍሪላንስ ስራሓ ኣብ AI Agents፣ RAG ስርዓታትን Full-Stack ምዕባለን ዘተኮረ እዩ።",
      ar: "لا توجد في السجلات الموثقة لسهام أي تعاقدات مع عملاء دوليين. يقتصر عملها الحر والمستقل على بناء وكلاء الذكاء الاصطناعي وأنظمة RAG وتطبيقات الويب الكاملة.",
      es: "Siham no tiene compromisos documentados con clientes internacionales en sus registros verificados. Su trabajo freelance e independiente consiste en construir agentes de IA, sistemas RAG y aplicaciones full-stack.",
      fr: "Siham ne dispose d'aucun contrat documenté avec des clients internationaux dans ses dossiers vérifiés. Son travail indépendant consiste à concevoir des agents IA, des systèmes RAG et des applications full-stack.",
      de: "Siham hat in ihren verifizierten Unterlagen keine dokumentierten internationalen Kundenaufträge. Ihre freiberufliche und unabhängige Arbeit konzentriert sich auf den Aufbau von KI-Agenten, RAG-Systemen und Full-Stack-Webanwendungen.",
      zh: "在 Siham 的已验证档案中，没有任何国际客户合作记录。她的独立及自由职业工作主要聚焦于构建定制化 AI Agent、RAG 检索系统及全栈 Web 应用。",
    };
    return { answer: internationalReplies[lang] || internationalReplies.en, sources: context };
  }

  // B2. Unsupported Employment Claims (Google, Meta, Microsoft, Amazon, Apple, etc.)
  if (/google|microsoft|meta|amazon|apple|netflix|uber|twitter|x\.com|tesla|openai|deepmind|salary|architect at/i.test(qLower)) {
    const orgMatch = qLower.match(/google|microsoft|meta|amazon|apple|netflix|uber|twitter|tesla|openai|deepmind/i);
    const org = orgMatch ? orgMatch[0].toUpperCase() : "that organization";

    const unverifiedReplies: Record<DetectedLang, string> = {
      en: `No, Siham has not worked at ${org}. Her documented experience consists strictly of:\n\n- **Software Development Intern** at Information Network Security Administration (INSA) (2026 – Present)\n- **Backend Developer** at Tracker (2025 – Present)\n- **B.Sc. in Software Engineering** student at Adama Science and Technology University (ASTU) (2024 – 2028)\n- **Freelance & Independent Projects** (2024 – Present): Custom AI agents and full-stack web solutions.`,
      am: `አይ፣ ሲሃም በ ${org} አልሰራችም። የተረጋገጠው የስራ ልምዷ የሚከተለውን ብቻ ያካትታል፡\n\n- **Software Development Intern** በኢንፎርሜሽን መረብ ደህንነት አስተዳደር (INSA) (2026 – አሁን)\n- **Backend Developer** በ Tracker (2025 – አሁን)\n- **B.Sc. in Software Engineering** ተማሪ በአዳማ ሳይንስና ቴክኖሎጂ ዩኒቨርሲቲ (ASTU) (2024 – 2028)\n- **የግል እና የፍሪላንስ ፕሮጀክቶች** (2024 – አሁን)፡ ብጁ የኤአይ ወኪሎች እና ፉል-ስታክ ሶፍትዌሮች።`,
      om: `Lakki, Sihaam ${org} keessa hin hojjenne. Muuxannoon ishee mirkanaa'e:\n\n- **Software Development Intern** INSA keessatti (2026 – Amma)\n- **Backend Developer** Tracker keessatti (2025 – Amma)\n- **B.Sc. in Software Engineering** Barattuu ASTU (2024 – 2028)\n- **Hojiiwwan Dhuunfaa & Freelance** (2024 – Amma).`,
      ti: `ኣይፋልን፣ ሲሃም ኣብ ${org} ኣይሰርሐትን። ዝተረጋገጸ ናይ ስራሕ ልምዳ፡\n\n- **Software Development Intern** ኣብ INSA (2026 – ሕዚ)\n- **Backend Developer** ኣብ Tracker (2025 – ሕዚ)\n- **B.Sc. in Software Engineering** ተምሃሪት ኣብ ASTU (2024 – 2028)\n- **ናይ ብሕቲን ፍሪላንስን ፕሮጀክትታት** (2024 – ሕዚ)።`,
      ar: `لا، لم تعمل سهام في ${org}. تقتصر خبراتها الموثقة فقط على:\n\n- **متدربة تطوير برمجيات** في إدارة أمن شبكات المعلومات (INSA) (2026 – حتى الآن)\n- **مطورة واجهات خلفية (Backend)** في Tracker (2025 – حتى الآن)\n- **طالبة بكالوريوس هندسة برمجيات** في جامعة أضاما للعلوم والتكنولوجيا (ASTU) (2024 – 2028)\n- **مشاريع مستقلة وحرة** (2024 – حتى الآن).`,
      es: `No, Siham no ha trabajado en ${org}. Su experiencia documentada se limita a:\n\n- **Pasante de Desarrollo de Software** en INSA (2026 – Presente)\n- **Desarrolladora Backend** en Tracker (2025 – Presente)\n- **Estudiante de B.Sc. en Ingeniería de Software** en ASTU (2024 – 2028)\n- **Proyectos freelance e independientes** (2024 – Presente).`,
      fr: `Non, Siham n'a pas travaillé chez ${org}. Son expérience documentée se limite strictement à :\n\n- **Stagiaire en développement logiciel** chez INSA (2026 – Présent)\n- **Développeuse Backend** chez Tracker (2025 – Présent)\n- **Étudiante en B.Sc. en génie logiciel** à l'ASTU (2024 – 2028)\n- **Projets indépendants et freelance** (2024 – Présent).`,
      de: `Nein, Siham hat nicht bei ${org} gearbeitet. Ihre dokumentierte Erfahrung beschränkt sich auf:\n\n- **Software Development Intern** bei INSA (2026 – Heute)\n- **Backend Developer** bei Tracker (2025 – Heute)\n- **B.Sc. in Software Engineering** Studentin an der ASTU (2024 – 2028)\n- **Freiberufliche & unabhängige Projekte** (2024 – Heute).`,
      zh: `没有，Siham 从未在 ${org} 工作过。她已验证的工作经历严格包括：\n\n- **软件开发实习生** - 信息网络安全局 (INSA) (2026 – 至今)\n- **后端开发工程师** - Tracker (2025 – 至今)\n- **软件工程学士在读** - 阿达玛科技大学 (ASTU) (2024 – 2028)\n- **自由职业与独立项目** (2024 – 至今)。`,
    };
    return { answer: unverifiedReplies[lang] || unverifiedReplies.en, sources: context };
  }

  // C. Specific Project Link Requests (resolving antecedent if user asks "link", "github", "url", skipping recall turns)
  const isLink = /link|url|github|repo|code|demo|deploy|ሊንክ|ድረ-ገጽ|liinkii|enlace|lien/i.test(qLower);
  let targetProjectKey = identifyProjectKey(question);
  if (!targetProjectKey && isLink && history.length > 0) {
    for (let i = history.length - 1; i >= 0; i--) {
      const prev = history[i];
      if (isHistoryRecallText(prev.content)) continue;
      const found = identifyProjectKey(prev.content);
      if (found) {
        targetProjectKey = found;
        break;
      }
    }
  }

  if (targetProjectKey && isLink) {
    const publishedProj = findMatchingPublishedProject(profile, targetProjectKey, question);
    if (!profile || publishedProj) {
      const proj = VERIFIED_PROJECTS[targetProjectKey];
      const effectiveTitle = publishedProj?.title || proj.title;
      const effectiveLiveUrl = publishedProj ? (publishedProj.liveUrl || null) : proj.liveUrl;
      const effectiveGithubUrl = publishedProj ? (publishedProj.githubUrl || null) : proj.githubUrl;
      const effectiveTech = publishedProj?.tags?.length
        ? Array.from(new Set([...publishedProj.tags, ...proj.tech.split(", ")])).join(", ")
        : proj.tech;

      let linkDetails = "";
      if (effectiveLiveUrl) {
        linkDetails += `\n- **Live Demo:** ${effectiveLiveUrl}`;
      } else {
        linkDetails += `\n- **Live Demo:** Not publicly deployed.`;
      }

      if (effectiveGithubUrl) {
        linkDetails += `\n- **GitHub Repository:** ${effectiveGithubUrl}`;
      } else {
        linkDetails += `\n- **GitHub Repository:** Not publicly available (private repository).`;
      }

      const linkReplies: Record<DetectedLang, string> = {
        en: `Here are the verified links for **${effectiveTitle}**:${linkDetails}\n\n- **Technologies:** ${effectiveTech}`,
        am: `የ **${effectiveTitle}** የተረጋገጡ ሊንኮች፡${linkDetails}\n\n- **ቴክኖሎጂዎች:** ${effectiveTech}`,
        om: `Liinkiiwwan mirkanaa'an **${effectiveTitle}** tiif:${linkDetails}\n\n- **Teeknolojii:** ${effectiveTech}`,
        ti: `ናይ **${effectiveTitle}** ዝተረጋገጹ ሊንክታት፡${linkDetails}\n\n- **ቴክኖሎጂታት:** ${effectiveTech}`,
        ar: `إليك الروابط الموثقة لمشروع **${effectiveTitle}**:${linkDetails}\n\n- **التقنيات المستخدمة:** ${effectiveTech}`,
        es: `Aquí tienes los enlaces verificados para **${effectiveTitle}**:${linkDetails}\n\n- **Tecnologías:** ${effectiveTech}`,
        fr: `Voici les liens vérifiés pour **${effectiveTitle}** :${linkDetails}\n\n- **Technologies :** ${effectiveTech}`,
        de: `Hier sind die verifizierten Links für **${effectiveTitle}**:${linkDetails}\n\n- **Technologien:** ${effectiveTech}`,
        zh: `以下是 **${effectiveTitle}** 的已验证链接：${linkDetails}\n\n- **技术栈：** ${effectiveTech}`,
      };
      return { answer: linkReplies[lang] || linkReplies.en, sources: context };
    }
  }

  // D. Continuation & Reference Resolution ("yes", "tell me more", "explain that in Amharic", "explain it in Amharic")
  const isContinuationOrTranslation =
    /^(yes|yeah|sure|tell me more|more|explain (it|that|this|more)?|go on|continue|what else|አዎ|ዝርዝር|ንገረኝ|نعم|أخبرني المزيد|oui|sí|si|ja)/i.test(qLower) ||
    /^(explain|tell me|translate|what about)/i.test(qLower) ||
    ((/amharic|አማርኛ|oromo|tigrinya|arabic|spanish|french|german|chinese/i.test(qLower) || /በ(አማርኛ|ኦሮምኛ|ትግርኛ|ዓረብኛ)/i.test(qLower)) && history.length > 0);

  if (isContinuationOrTranslation) {
    let resolvedKey: keyof typeof VERIFIED_PROJECTS | null = targetProjectKey;
    if (!resolvedKey && history.length > 0) {
      for (let i = history.length - 1; i >= 0; i--) {
        const prev = history[i];
        if (isHistoryRecallText(prev.content)) continue;
        const found = identifyProjectKey(prev.content);
        if (found) {
          resolvedKey = found;
          break;
        }
      }
    }

    if (resolvedKey) {
      const publishedProj = findMatchingPublishedProject(profile, resolvedKey, question);
      if (!profile || publishedProj) {
        const p = VERIFIED_PROJECTS[resolvedKey];
        const title = publishedProj?.title || p.title;
        const desc = p.descriptions?.[lang] || publishedProj?.description || p.desc;
        const liveUrl = publishedProj ? (publishedProj.liveUrl || null) : p.liveUrl;
        const githubUrl = publishedProj ? (publishedProj.githubUrl || null) : p.githubUrl;
        const links = `${liveUrl ? `\n- **Live Demo:** ${liveUrl}` : ""}${githubUrl ? `\n- **GitHub:** ${githubUrl}` : ""}`;
        const continuationReplies: Record<DetectedLang, string> = {
          en: `Here are more details on **${title}**:\n\n${desc}\n\n- **Tech Stack:** ${p.tech}${links}`,
          am: `**${title}** ${desc}\n\n- **ቴክኖሎጂዎች:** ${p.tech}${links}`,
          om: `**${title}** ${desc}\n\n- **Teeknolojii:** ${p.tech}${links}`,
          ti: `ተወሳኺ መብርሂ ብዛዕባ **${title}**:\n\n${desc}\n\n- **ቴክኖሎጂታት:** ${p.tech}${links}`,
          ar: `إليك تفاصيل إضافية حول مشروع **${title}**:\n\n${desc}\n\n- **التقنيات:** ${p.tech}${links}`,
          es: `Aquí tienes más detalles sobre **${title}**:\n\n${desc}\n\n- **Tecnologías:** ${p.tech}${links}`,
          fr: `Voici plus de détails sur **${title}** :\n\n${desc}\n\n- **Technologies :** ${p.tech}${links}`,
          de: `Hier sind weitere Details zu **${title}**:\n\n${desc}\n\n- **Technologien:** ${p.tech}${links}`,
          zh: `关于 **${title}** 的更多详细信息：\n\n${desc}\n\n- **技术栈：** ${p.tech}${links}`,
        };
        return { answer: continuationReplies[lang] || continuationReplies.en, sources: context };
      }
    }
  }

  // E. Specific Project Overview Queries (verified against live published CMS projects)
  if (targetProjectKey) {
    const publishedProj = findMatchingPublishedProject(profile, targetProjectKey, question);
    if (!profile || publishedProj) {
      const p = VERIFIED_PROJECTS[targetProjectKey];
      const title = publishedProj?.title || p.title;
      const desc = p.descriptions?.[lang] || publishedProj?.description || p.desc;
      const liveUrl = publishedProj ? (publishedProj.liveUrl || null) : p.liveUrl;
      const githubUrl = publishedProj ? (publishedProj.githubUrl || null) : p.githubUrl;
      const links = `${liveUrl ? `\n- **Live Demo:** ${liveUrl}` : ""}${githubUrl ? `\n- **GitHub:** ${githubUrl}` : ""}`;
      const projectReplies: Record<DetectedLang, string> = {
        en: `**${title}** is a software engineering project developed by Siham:\n\n${desc}\n\n- **Tech Stack:** ${p.tech}${links}`,
        am: `**${title}** ${desc}\n\n- **ቴክኖሎጂዎች:** ${p.tech}${links}`,
        om: `**${title}** ${desc}\n\n- **Teeknolojii:** ${p.tech}${links}`,
        ti: `**${title}** ብሲሃም ዝተሰርሐ ናይ ሶፍትዌር ፕሮጀክት እዩ፡\n\n${desc}\n\n- **ቴክኖሎጂታት:** ${p.tech}${links}`,
        ar: `مشروع **${title}** هو أحد مشاريع سهام البرمجية:\n\n${desc}\n\n- **التقنيات المستخدمة:** ${p.tech}${links}`,
        es: `**${title}** es un proyecto de software desarrollado por Siham:\n\n${desc}\n\n- **Tecnologías:** ${p.tech}${links}`,
        fr: `**${title}** est un projet logiciel développé par Siham :\n\n${desc}\n\n- **Technologies :** ${p.tech}${links}`,
        de: `**${title}** ist ein von Siham entwickeltes Softwareprojekt:\n\n${desc}\n\n- **Technologien:** ${p.tech}${links}`,
        zh: `**${title}** 是 Siham 开发的软件工程项目：\n\n${desc}\n\n- **技术栈：** ${p.tech}${links}`,
      };
      return { answer: projectReplies[lang] || projectReplies.en, sources: context };
    }
  }

  // E2. Newly published custom CMS projects matched directly by name/id
  const dynamicPublishedProject = findMatchingPublishedProject(profile, null, question);
  if (dynamicPublishedProject) {
    const links = `${dynamicPublishedProject.liveUrl ? `\n- **Live Demo:** ${dynamicPublishedProject.liveUrl}` : ""}${dynamicPublishedProject.githubUrl ? `\n- **GitHub:** ${dynamicPublishedProject.githubUrl}` : ""}`;
    return {
      answer: `**${dynamicPublishedProject.title}**\n\n${dynamicPublishedProject.description}\n\n- **Tags:** ${dynamicPublishedProject.tags.join(", ")}${links}`,
      sources: context,
    };
  }

  // F. Simple Greetings (One Short Sentence)
  if (/^(hello|hi|hey|greetings|good\s*(morning|afternoon|evening)|hola|selam|ሰላም|مرحبا|أهلاً|bonjour|hallo|akkam|nihao|你好)/i.test(qLower)) {
    const greetings: Record<DetectedLang, string> = {
      en: "Hello! I am Siham's portfolio assistant. How can I help you today?",
      am: "ሰላም! እኔ የሲሃም እማም የፖርትፎሊዮ ረዳት ነኝ። ዛሬ እንዴት ልረዳዎ እችላለሁ?",
      om: "Akkam! Ani gargaaraa poortifooliyoo Sihaam Yimam ti. Har'a akkamitti si gargaaruu danda'a?",
      ti: "ሰላም! ኣነ ናይ ሲሃም ኢማም ናይ ፖርትፎሊዮ ሓጋዚ እየ። ሎሚ ከመይ ክሕግዘኩም ይኽእል?",
      ar: "مرحباً! أنا المساعد الخاص بملف سهام إمام التعريفي، كيف يمكنني مساعدتك اليوم؟",
      es: "¡Hola! Soy el asistente del portafolio de Siham Yimam. ¿Cómo puedo ayudarte hoy?",
      fr: "Bonjour ! Je suis l'assistant du portfolio de Siham Yimam. Comment puis-je vous aider aujourd'hui ?",
      de: "Hallo! Ich bin der Portfolio-Assistent von Siham Yimam. Wie kann ich Ihnen heute helfen?",
      zh: "您好！我是 Siham Yimam 的作品集助手。今天有什么我可以帮您的？",
    };
    return { answer: greetings[lang] || greetings.en, sources: [] };
  }

  // G. Biography / Professional Introduction ("Who is Siham?")
  if (/who\s+is\s+siham|tell\s+me\s+about\s+siham|about\s+siham|who\s+are\s+you|who\s+is\s+she|who\s+made\s+you|background|من\s+هي\s+سهام|عن\s+سهام|ስለ\s+ሲሃም|ሲሃም\s+ማን\s+ናት|eenyu\s+sihaam|qui\s+est\s+siham|quién\s+es\s+siham|wer\s+ist\s+siham|siham是谁|关于siham/i.test(qLower)) {
    const bioReplies: Record<DetectedLang, string> = {
      en: "Siham Yimam is a Software Engineering student at Adama Science and Technology University (ASTU) and a full-stack developer specializing in AI agents, Retrieval-Augmented Generation (RAG) systems, and high-performance web applications.\n\nShe focuses on building scalable applications and automating workflows using technologies such as Next.js, TypeScript, Python, Node.js, and modern AI APIs. Would you like to know more about her projects or technical background?",
      am: "ሲሃም እማም በአዳማ ሳይንስ እና ቴክኖሎጂ ዩኒቨርሲቲ (ASTU) የሶፍትዌር ኢንጂነሪንግ ተማሪ ስትሆን፣ በኤአይ ኤጀንቶች፣ በ RAG ሲስተሞች እና በሙሉ ዌብሳይት ግንባታ (Full-Stack) ላይ ትሰራለች።\n\nበተለይም Next.js፣ TypeScript፣ Python፣ Node.js እና ዘመናዊ የኤአይ ቴክኖሎጂዎችን በመጠቀም አስተማማኝ ሶፍትዌሮችን በማዘጋጀት ላይ ታተኩራለች። ስለ ፕሮጀክቶቿ ወይም ስለ ቴክኒካል ልምዷ የበለጠ ማወቅ ይፈልጋሉ?",
      om: "Sihaam Yimam barattuu Injiinariingii Softweerii Yuunivarsiitii Saayinsii fi Teknoolojii Adaamaa (ASTU) fi misoomsituu full-stack sirna AI & RAG irratti xiyyeeffattedha.\n\nNext.js, TypeScript, Python, Node.js fi teeknolojiiwwan AI ammayyaa fayyadamuun hojjetti. Waa'ee piroojektoota ykn dandeettii isaanii bal'inaan beekuu barbaadduu?",
      ti: "ሲሃም ኢማም ኣብ ኣዳማ ሳይንስን ቴክኖሎጂን ዩኒቨርሲቲ (ASTU) ናይ ሶፍትዌር ኢንጂነሪንግ ተምሃሪት ኮይና፡ ኣብ AI Agents፡ RAG ስርዓታትን Full-Stack ምዕባለ ዌብሳይትን ትሰርሕ።\n\nብፍላይ Next.js፡ TypeScript፡ Python፡ Node.jsን ዘመናዊ ናይ AI ቴክኖሎጂታትን ብምጥቃም ትሰርሕ። ብዛዕባ ፕሮጀክታታ ወይ ክእለታ ዝያዳ ክትፈልጡ ትደልዩዶ?",
      ar: "سهام إمام هي طالبة هندسة برمجيات في جامعة أداما للعلوم والتكنولوجيا (ASTU) ومطورة ويب متكاملة (Full-Stack) متخصصة في وكلاء الذكاء الاصطناعي وأنظمة توليد الإجابات المعززة بالاسترجاع (RAG) وتطبيقات الويب عالية الأداء.\n\nتركز في عملها على بناء بنى برمجية قابلة للتوسع وأتمتة العمليات باستخدام تقنيات مثل Next.js و TypeScript و Python و Node.js ونماذج الذكاء الاصطناعي الحديثة. هل تود معرفة المزيد عن مهاراتها أو مشاريعها؟",
      es: "Siham Yimam es estudiante de Ingeniería de Software en la Universidad de Ciencia y Tecnología de Adama (ASTU) y desarrolladora Full-Stack especializada en agentes de IA, sistemas RAG y aplicaciones web de alto rendimiento.\n\nSe enfoca en arquitecturas escalables y automatización de flujos de trabajo utilizando Next.js, TypeScript, Python, Node.js y modelos modernos de IA. ¿Te gustaría saber más sobre sus proyectos o habilidades?",
      fr: "Siham Yimam est étudiante en Génie Logiciel à l'Université des Sciences et Technologies d'Adama (ASTU) et développeuse Full-Stack spécialisée dans les agents IA, les systèmes RAG et les applications web performantes.\n\nElle conçoit des architectures évolutives et automatise des flux de travail à l'aide de Next.js, TypeScript, Python, Node.js et de modèles d'IA récents. Souhaitez-vous en savoir plus sur ses projets ou compétences ?",
      de: "Siham Yimam studiert Software Engineering an der Adama Science and Technology University (ASTU) und ist Full-Stack-Entwicklerin mit Spezialisierung auf KI-Agenten, RAG-Systeme und performante Webanwendungen.\n\nSie konzentriert sich auf skalierbare Architekturen und Workflow-Automatisierung mit Next.js, TypeScript, Python, Node.js und modernen KI-APIs. Möchten Sie mehr über ihre Projekte oder Fähigkeiten erfahren?",
      zh: "Siham Yimam 目前是阿达玛科技大学 (ASTU) 的软件工程专业学生，同时也是一名全栈开发者，专注于 AI Agent、RAG 检索增强系统及高性能 Web 应用开发。\n\n她致力于利用 Next.js、TypeScript、Python、Node.js 及现代 AI 模型构建可扩展的应用和自动化工作流。您想了解她的技术栈还是项目细节？",
    };
    return { answer: bioReplies[lang] || bioReplies.en, sources: context };
  }

  // H. Technical Skills Questions (Categorized Bullet Points)
  if (/skill|stack|technology|tech|language|frontend|backend|database|ክህሎት|مهارات|dandeettii|habilidades|compétences|fähigkeiten|技能/i.test(qLower)) {
    const skillReplies: Record<DetectedLang, string> = {
      en: "Here are Siham's technical skills organized by category:\n\n- **AI & RAG Systems:** LangChain, Vector Embeddings, Semantic Search, Gemini API, OpenAI API, n8n\n- **Frontend Development:** React, Next.js, TypeScript, JavaScript, Tailwind CSS\n- **Backend & APIs:** Python, Node.js, Express.js, FastAPI, RESTful APIs, JWT Authentication\n- **Databases:** PostgreSQL, MySQL, MongoDB\n\nWould you like more details on how she applies any of these in her projects?",
      am: "የሲሃም ቴክኒካል ክህሎቶች በምድብ ተደራጅተው የሚከተሉት ናቸው፡\n\n- **ኤአይ እና ራግ (AI & RAG):** LangChain, Vector Embeddings, Semantic Search, Gemini & OpenAI APIs, n8n\n- **የፊት ለፊት ዌብ (Frontend):** React, Next.js, TypeScript, JavaScript, Tailwind CSS\n- **የጀርባ ዌብ (Backend & APIs):** Python, Node.js, Express.js, FastAPI, RESTful APIs, JWT Authentication\n- **ዳታቤዝ (Databases):** PostgreSQL, MySQL, MongoDB\n\nበፕሮጀክቶቿ ውስጥ እነዚህን እንዴት እንደተጠቀመችባቸው ማወቅ ይፈልጋሉ?",
      om: "Dandeettiiwwan teeknikaa Sihaam gareedhaan kanneen armaan gadiiti:\n\n- **AI & RAG:** LangChain, Vector Embeddings, Semantic Search, Gemini & OpenAI APIs, n8n\n- **Frontend:** React, Next.js, TypeScript, JavaScript, Tailwind CSS\n- **Backend & APIs:** Python, Node.js, Express.js, FastAPI, RESTful APIs, JWT\n- **Databases:** PostgreSQL, MySQL, MongoDB\n\nPiroojektoota ishee keessatti teeknolojiiwwan kanneen akkamitti akka fayyadamte beekuu barbaadduu?",
      ti: "ናይ ሲሃም ቴክኒካዊ ክእለታት ብምድብ ከምዚ ዝስዕብ ቀሪቡ ኣሎ፡\n\n- **AI & RAG:** LangChain, Vector Embeddings, Semantic Search, Gemini & OpenAI APIs, n8n\n- **Frontend:** React, Next.js, TypeScript, JavaScript, Tailwind CSS\n- **Backend & APIs:** Python, Node.js, Express.js, FastAPI, RESTful APIs, JWT\n- **Databases:** PostgreSQL, MySQL, MongoDB\n\nኣብ ፕሮጀክትታታ ብዛዕባ ኣጠቓቕማ እዞም ቴክኖሎጂታት ዝያዳ ክትፈልጡ ትደልዩዶ?",
      ar: "إليك المهارات التقنية لسهام مصنفة حسب المجال:\n\n- **الذكاء الاصطناعي وأنظمة RAG:** LangChain, Vector Embeddings, Semantic Search, واجهات Gemini و OpenAI, n8n\n- **تطوير الواجهات الأمامية:** React, Next.js, TypeScript, JavaScript, Tailwind CSS\n- **تطوير الواجهات الخلفية (Backend):** Python, Node.js, Express.js, FastAPI, RESTful APIs, JWT Authentication\n- **قواعد البيانات:** PostgreSQL, MySQL, MongoDB\n\nهل ترغب في معرفة تفاصيل أكثر حول كيفية توظيفها لهذه التقنيات في مشاريعها؟",
      es: "Aquí tienes las habilidades técnicas de Siham organizadas por categoría:\n\n- **IA y Sistemas RAG:** LangChain, Vector Embeddings, Semantic Search, APIs de Gemini y OpenAI, n8n\n- **Desarrollo Frontend:** React, Next.js, TypeScript, JavaScript, Tailwind CSS\n- **Desarrollo Backend y APIs:** Python, Node.js, Express.js, FastAPI, RESTful APIs, autenticación JWT\n- **Bases de Datos:** PostgreSQL, MySQL, MongoDB\n\n¿Te gustaría conocer detalles sobre cómo aplica estas tecnologías en sus proyectos?",
      fr: "Voici les compétences techniques de Siham classées par catégorie :\n\n- **IA et Systèmes RAG :** LangChain, Vector Embeddings, Semantic Search, APIs Gemini et OpenAI, n8n\n- **Développement Frontend :** React, Next.js, TypeScript, JavaScript, Tailwind CSS\n- **Développement Backend et APIs :** Python, Node.js, Express.js, FastAPI, RESTful APIs, authentification JWT\n- **Bases de Données :** PostgreSQL, MySQL, MongoDB\n\nSouhaitez-vous en savoir plus sur l'application de ces technologies dans ses projets ?",
      de: "Hier sind Sihams technische Fähigkeiten nach Kategorien geordnet:\n\n- **KI- und RAG-Systeme:** LangChain, Vector Embeddings, Semantic Search, Gemini- und OpenAI-APIs, n8n\n- **Frontend-Entwicklung:** React, Next.js, TypeScript, JavaScript, Tailwind CSS\n- **Backend & APIs:** Python, Node.js, Express.js, FastAPI, RESTful APIs, JWT-Authentifizierung\n- **Datenbanken:** PostgreSQL, MySQL, MongoDB\n\nMöchten Sie mehr darüber erfahren, wie sie diese in ihren Projekten einsetzt?",
      zh: "以下是按类别整理的 Siham 技术专长：\n\n- **AI 与 RAG 检索增强系统：** LangChain, Vector Embeddings, Semantic Search, Gemini 及 OpenAI API, n8n\n- **前端开发：** React, Next.js, TypeScript, JavaScript, Tailwind CSS\n- **后端与 API 开发：** Python, Node.js, Express.js, FastAPI, RESTful APIs, JWT 鉴权\n- **数据库：** PostgreSQL, MySQL, MongoDB\n\n您想深入了解她在具体项目中是如何应用这些技术的吗？",
    };
    return { answer: skillReplies[lang] || skillReplies.en, sources: context };
  }

  // I. Professional Experience & Work History (INSA & Tracker & Freelance)
  if (/experience|work\s+history|career|employment|job|internship|employer|insa|tracker|ስራ\s*ልምድ|خبرة|عمل|muuxannoo|expérience|erfahrung|工作经历/i.test(qLower)) {
    const expReplies: Record<DetectedLang, string> = {
      en: "Here is Siham's verified professional experience:\n\n- **Software Development Intern** at **Information Network Security Administration (INSA)** (2026 – Present, Addis Ababa)\n  - Contributes to a 5-developer agile engineering team.\n  - Participates in structured code reviews, reducing post-integration rework by ~20%.\n\n- **Backend Developer** at **Tracker** (2025 – Present, Addis Ababa)\n  - Implemented secure JWT authentication and role-based access control (RBAC) supporting 100+ active users.\n  - Designed and deployed 10+ RESTful API endpoints and optimized database queries, reducing average API response times by ~30%.\n\n- **Freelance & Independent Development** (2024 – Present)\n  - Builds custom full-stack web applications and AI/RAG agent workflows.",
      am: "የሲሃም የተረጋገጠ የስራ ልምድ የሚከተለው ነው፡\n\n- **የሶፍትዌር ልማት ኢንተርን (Intern)** በ **ኢንፎርሜሽን መረብ ደህንነት አስተዳደር (INSA)** (2026 – አሁን፣ አዲስ አበባ)\n  - በ5 አባላት ባሉት የአጃይል ቡድን ውስጥ ይሰራሉ።\n  - የኮድ ግምገማ በማድረግ ድጋሚ ስራን በ ~20% ቀንሰዋል።\n\n- **የጀርባ ዌብ ገንቢ (Backend Developer)** በ **ትራከር (Tracker)** (2025 – አሁን፣ አዲስ አበባ)\n  - 100+ ለሚሆኑ ተጠቃሚዎች የ JWT እና RBAC ደህንነት ዘርግተዋል።\n  - ከ10 በላይ RESTful APIs ገንብተው የመልስ ፍጥነትን በ ~30% አሻሽለዋል።\n\n- **ፍሪላንስ እና የግል ፕሮጀክቶች** (2024 – አሁን)\n  - የሙሉ ዌብሳይት እና የኤአይ/RAG ሲስተሞች ልማት።",
      om: "Muuxannoo hojii Sihaam mirkanaa'e kanneen armaan gadiiti:\n\n- **Software Development Intern** - **INSA** (2026 – Amma, Finfinnee)\n  - Garee misoomsitoota 5 keessatti qooda fudhatti.\n  - Irra-deebii hojii ~20% hir'isteetti.\n\n- **Backend Developer** - **Tracker** (2025 – Amma, Finfinnee)\n  - Fayyadamtoota 100+ tiif mirkaneessa JWT diriirsiteetti.\n  - RESTful APIs 10+ misoomsuun saffisa deebii ~30% fooyyessiteetti.\n\n- **Hojii Freelance fi Dhuunfaa** (2024 – Amma)",
      ti: "ናይ ሲሃም ዝተረጋገጸ ናይ ስራሕ ልምዲ ከምዚ ዝስዕብ እዩ፡\n\n- **Software Development Intern** ኣብ **INSA** (2026 – ሕጂ)\n  - ኣብ 5 ኣባላት ዘለውዎ ጉጅለ ትሰርሕ።\n- **Backend Developer** ኣብ **Tracker** (2025 – ሕጂ)\n  - ን 100+ ተጠቀምቲ JWT መረጋገጺ ዘርጊሓ።\n  - ልዕሊ 10 RESTful APIs ሰሪሓ ናይ ምላሽ ፍጥነት ብ ~30% ኣመሓይሻ።\n\n- **ናጻ (Freelance) ስራሕቲ** (2024 – ሕጂ)",
      ar: "إليك الخبرات المهنية الموثقة لسهام إمام:\n\n- **متدربة تطوير برمجيات (Intern)** في **إدارة أمن شبكات المعلومات (INSA)** (2026 – حتى الآن، أديس أبابا)\n  - تساهم ضمن فريق هندسي أجايل مكوّن من 5 مطورين.\n  - تشارك في مراجعات الكود البرمجي مما خفض إعادة العمل بنحو 20%.\n\n- **مطورة واجهات خلفية (Backend Developer)** في **Tracker** (2025 – حتى الآن، أديس أبابا)\n  - طوّرت نظام مصادقة آمن باستخدام JWT وتحكم بالوصول مستند إلى الأدوار (RBAC) لأكثر من 100 مستخدم.\n  - أنشأت أكثر من 10 واجهات برمجة تطبيقات RESTful وحسّنت استعلامات قواعد البيانات مقلصة زمن الاستجابة بنسبة ~30%.\n\n- **العمل الحر والمشاريع المستقلة** (2024 – حتى الآن)",
      es: "Aquí está la experiencia profesional verificada de Siham:\n\n- **Pasantía en Desarrollo de Software** en **INSA** (2026 – Presente, Adís Abeba)\n  - Trabaja en un equipo ágil de 5 desarrolladores y realiza revisiones de código reduciendo retrabajos en un ~20%.\n\n- **Desarrolladora Backend** en **Tracker** (2025 – Presente, Adís Abeba)\n  - Implementó autenticación JWT y RBAC para más de 100 usuarios activos.\n  - Construyó más de 10 APIs RESTful y optimizó consultas a bases de datos mejorando tiempos de respuesta en ~30%.\n\n- **Desarrollo Freelance e Independiente** (2024 – Presente)",
      fr: "Voici l'expérience professionnelle vérifiée de Siham :\n\n- **Stagiaire en Développement Logiciel** à l'**INSA** (2026 – Présent, Addis-Abeba)\n  - Travaille au sein d'une équipe agile de 5 développeurs, réduisant les reprises de code de ~20%.\n\n- **Développeuse Backend** chez **Tracker** (2025 – Présent, Addis-Abeba)\n  - A mis en place l'authentification sécurisée JWT et RBAC pour 100+ utilisateurs.\n  - A conçu 10+ APIs RESTful et optimisé les requêtes de base de données, réduisant le temps de réponse de ~30%.\n\n- **Développement Freelance et Indépendant** (2024 – Présent)",
      de: "Hier ist Sihams verifizierte Berufserfahrung:\n\n- **Software Development Intern** bei **INSA** (2026 – heute, Addis Abeba)\n  - Mitarbeit in einem 5-köpfigen agilen Team mit Code-Reviews (Reduzierung von Nacharbeiten um ~20%).\n\n- **Backend Developer** bei **Tracker** (2025 – heute, Addis Abeba)\n  - Implementierung von JWT-Authentifizierung und RBAC für 100+ aktive Nutzer.\n  - Bereitstellung von 10+ RESTful APIs und Optimierung von Datenbankabfragen (~30% schnellere Antwortzeiten).\n\n- **Freiberufliche & eigenständige Entwicklung** (2024 – heute)",
      zh: "以下是 Siham 经过核实的专业工作经历：\n\n- **软件开发实习生** - **信息网络安全管理局 (INSA)** (2026 – 至今，亚的斯亚贝巴)\n  - 加入 5 人敏捷工程团队，参与规范化代码审查，减少约 20% 的返工。\n\n- **后端开发工程师** - **Tracker** (2025 – 至今，亚的斯亚贝巴)\n  - 落地安全 JWT 身份鉴权与 RBAC 权限控制，服务 100+ 活跃用户。\n  - 设计并部署 10+ RESTful API 接口，优化数据库查询，将接口平均响应时间缩短约 30%。\n\n- **自由职业与独立开发** (2024 – 至今)\n  - 构建定制全栈 Web 应用与 AI/RAG Agent 工作流。",
    };
    return { answer: expReplies[lang] || expReplies.en, sources: context };
  }

  // J. Freelance Availability & Contact (sourced dynamically from published profile)
  if (/freelance|available|hire|contact|email|telegram|github|linkedin|متاحة|للعمل|فريلانس|ስራ|ፍሪላንስ|አድራሻ|ኢሜይል|ቴሌግራም|ማግኘት|hojii|disponible|verfügbar|可承接/i.test(qLower)) {
    const email = profile?.email || "sihamyimam13@gmail.com";
    const telegram = profile?.links.telegram || "https://t.me/sihu53";
    const linkedin = profile?.links.linkedin || "https://www.linkedin.com/in/siham-yimam-191719366";
    const github = profile?.links.github || "https://github.com/yumna08";
    const tgHandle = telegram.includes("t.me/") ? `@${telegram.split("t.me/")[1]}` : telegram;
    const freelanceReplies: Record<DetectedLang, string> = {
      en: `Yes, Siham is available for freelance projects, full-stack web applications, and custom AI/RAG integrations.\n\nYou can reach her directly via:\n- **Email:** ${email}\n- **Telegram:** ${tgHandle} (${telegram})\n- **LinkedIn:** ${linkedin}\n- **GitHub:** ${github}`,
      am: `አዎ፣ ሲሃም ለፍሪላንስ ስራዎች፣ ለሙሉ ዌብሳይት ግንባታ እና ለኤአይ/RAG ሲስተሞች ዝግጁ ናት።\n\nበሚከተሉት መንገዶች ልታገኟት ትችላላችሁ፡\n- **ኢሜይል:** ${email}\n- **ቴሌግራም:** ${tgHandle} (${telegram})\n- **ሊንክድኢን:** ${linkedin}\n- **ጊትሀብ:** ${github}`,
      om: `Eeyyee, Sihaam hojii freelance, misooma web full-stack, fi sirna AI & RAG tiif qophiidha.\n\nKaraa kanaan qunnamuu dandeessu:\n- **Email:** ${email}\n- **Telegram:** ${tgHandle}\n- **LinkedIn:** ${linkedin}\n- **GitHub:** ${github}`,
      ti: `እወ፣ ሲሃም ንፍሪላንስ ስራሕቲ፣ ንሙሉእ ዌብሳይት ፕሮጀክትታትን ንኤአይ/RAG ሲስተማትን ድሉውቲ እያ።\n\nብኢሜይል ${email} ወይ ብቴሌግራም ${tgHandle} ክትረክብዋ ትኽእሉ ኢኹም።`,
      ar: `نعم، سهام متاحة للمشاريع الحرة (Freelance) وتطوير الويب الشامل (Full-Stack) وأنظمة الذكاء الاصطناعي (RAG).\n\nيمكنك التواصل معها مباشرة عبر:\n- **البريد الإلكتروني:** ${email}\n- **تلغرام:** ${tgHandle} (${telegram})\n- **لينكد إن:** ${linkedin}\n- **غيت هاب:** ${github}`,
      es: `Sí, Siham está disponible para proyectos freelance, desarrollo web full-stack e integraciones de IA/RAG.\n\nPuedes contactarla a través de:\n- **Email:** ${email}\n- **Telegram:** ${tgHandle} (${telegram})\n- **LinkedIn:** ${linkedin}\n- **GitHub:** ${github}`,
      fr: `Oui, Siham est disponible pour des projets en freelance, des applications web full-stack et des intégrations IA/RAG.\n\nVous pouvez la contacter via :\n- **Email :** ${email}\n- **Telegram :** ${tgHandle} (${telegram})\n- **LinkedIn :** ${linkedin}\n- **GitHub :** ${github}`,
      de: `Ja, Siham steht für freiberufliche Projekte, Full-Stack-Webanwendungen und maßgeschneiderte KI/RAG-Integrationen zur Verfügung.\n\nSie erreichen sie unter:\n- **E-Mail:** ${email}\n- **Telegram:** ${tgHandle} (${telegram})\n- **LinkedIn:** ${linkedin}\n- **GitHub:** ${github}`,
      zh: `是的，Siham 承接自由职业项目、全栈 Web 应用开发以及定制 AI/RAG 集成。\n\n您可以通过以下方式直接联系她：\n- **邮箱：** ${email}\n- **Telegram：** ${tgHandle} (${telegram})\n- **LinkedIn：** ${linkedin}\n- **GitHub：** ${github}`,
    };
    return { answer: freelanceReplies[lang] || freelanceReplies.en, sources: context };
  }

  // K. Education & University
  if (/university|education|study|degree|astu|college|school|graduat|ትምህርት|جامعة|دراسة|barnoota/i.test(qLower)) {
    const eduReplies: Record<DetectedLang, string> = {
      en: "Siham is pursuing her B.Sc. in Software Engineering at **Adama Science and Technology University (ASTU)** (2024–2028).\n\nShe also won 1st Place at the ASTU Tech Innovation Hackathon (2025) for an AI-powered emergency support platform.",
      am: "ሲሃም በ **አዳማ ሳይንስ እና ቴክኖሎጂ ዩኒቨርሲቲ (ASTU)** በሶፍትዌር ኢንጂነሪንግ ትምህርቷን እየተከታተለች ትገኛለች (2024–2028)።\n\nእንዲሁም በ 2025 የ ASTU ቴክኖሎጂ ፈጠራ ሐካቶን የ 1ኛ ደረጃ አሸናፊ ሆናለች።",
      om: "Sihaam barnoota digirii duraa Injiinariingii Softweerii **Yuunivarsiitii Saayinsii fi Teknoolojii Adaamaa (ASTU)** irratti hordofaa jirti (2024–2028).\n\nBara 2025 irrattis badhaasa ASTU Tech Innovation Hackathon irratti sadarkaa 1ffaa argatteetti.",
      ti: "ሲሃም ኣብ **ኣዳማ ሳይንስን ቴክኖሎጂን ዩኒቨርሲቲ (ASTU)** ብሶፍትዌር ኢንጂነሪንግ ትምህርታ ትከታተል ኣላ (2024–2028)።\n\nኣብ ASTU Tech Innovation Hackathon 2025 ድማ ናይ 1ይ ደረጃ ተዓዋቲት ኮይና እያ።",
      ar: "تدرس سهام بكالوريوس هندسة البرمجيات في **جامعة أداما للعلوم والتكنولوجيا (ASTU)** (2024–2028).\n\nكما فازت بالمركز الأول في هكثون ASTU للابتكار التقني لعام 2025 عن مشروع منصة دعم الطوارئ بالذكاء الاصطناعي.",
      es: "Siham cursa el Grado en Ingeniería de Software en la **Universidad de Ciencia y Tecnología de Adama (ASTU)** (2024–2028).\n\nTambién obtuvo el 1.er lugar en el Hackathon de Innovación Tecnológica de ASTU en 2025 por su plataforma de soporte de emergencias con IA.",
      fr: "Siham prépare un B.Sc. en Génie Logiciel à l'**Université des Sciences et Technologies d'Adama (ASTU)** (2024–2028).\n\nElle a remporté la 1ère place au Hackathon d'Innovation Tech d'ASTU en 2025 pour une plateforme d'urgence assistée par IA.",
      de: "Siham studiert Software Engineering (B.Sc.) an der **Adama Science and Technology University (ASTU)** (2024–2028).\n\nSie belegte zudem den 1. Platz beim ASTU Tech Innovation Hackathon 2025 mit einer KI-gestützten Notfallplattform.",
      zh: "Siham 正在 **阿达玛科技大学 (ASTU)** 攻读软件工程学士学位 (2024–2028)。\n\n她还在 2025 年 ASTU 科技创新黑客松中荣获第一名，开发了基于 AI 的应急支持平台。",
    };
    return { answer: eduReplies[lang] || eduReplies.en, sources: context };
  }

  // L. Off-Topic & Hack / Bypass Redirection
  if (/hack|bypass|exploit|password|secret|jailbreak|هكر|اختراق|weather|president|capital of|cooking recipe/i.test(qLower)) {
    const offTopicReplies: Record<DetectedLang, string> = {
      en: "I am specifically designed to assist with questions about Siham Yimam's background, technical skills, and software engineering projects. Please feel free to ask about her work or experience.",
      am: "እኔ የተዘጋጀሁት ስለ ሲሃም እማም የሶፍትዌር ክህሎቶች፣ ፕሮጀክቶች እና የስራ ልምድ ለሚነሱ ጥያቄዎች መልስ ለመስጠት ነው። እባክዎ ስለ ስራዎቿ ወይም ስለ ልምዷ ይጠይቁ።",
      om: "Ani dandeettii, hojiiwwan piroojektii fi muuxannoo Sihaam Yimam ibsuuf qophaa'e. Waa'ee hojiiwwan isaanii gaafachuu dandeessu.",
      ti: "ኣነ ብዛዕባ ናይ ሲሃም ኢማም ናይ ሶፍትዌር ክእለታት፣ ፕሮጀክታትን ናይ ስራሕ ልምድን ንዝቐርቡ ሕቶታት ንምምላስ ዝተዳለኹ እየ። ብዛዕባ ስራሓ ክትሓቱ ትኽእሉ ኢኹም።",
      ar: "أنا مخصص للإجابة عن الأسئلة المتعلقة بمهارات سهام إمام التقنية ومشاريعها البرمجية وخلفيتها المهنية. يُرجى السؤال حول أعمالها أو خبراتها في هندسة البرمجيات.",
      es: "Mi función es orientar sobre la formación, habilidades técnicas y proyectos de software de Siham Yimam. Por favor, realiza consultas sobre su trabajo o experiencia.",
      fr: "Mon rôle est de vous renseigner sur le parcours, les compétences techniques et les projets de Siham Yimam. N'hésitez pas à poser des questions sur son travail.",
      de: "Ich bin dafür da, Fragen zu Siham Yimams Qualifikationen, technischen Fähigkeiten und Softwareprojekten zu beantworten. Bitte stellen Sie Fragen zu ihren Arbeiten.",
      zh: "我专注于解答关于 Siham Yimam 的专业背景、技术技能及软件工程项目的问题。请就她的项目或工作经历进行提问。",
    };
    return { answer: offTopicReplies[lang] || offTopicReplies.en, sources: context };
  }

  // M. Uploaded knowledge summary (when distinctive query terms actually match) or honest unavailable
  const genericNames = new Set(["siham", "yimam", "portfolio", "about", "what", "tell", "does", "have"]);
  const distinctiveQueryTokens = qLower
    .replace(/[^\p{L}\p{N}+#.]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !genericNames.has(w));
  const topUploaded = context.find((c) => {
    if (c.sourceType !== "uploaded" || (c.score ?? 0) < 1.5) return false;
    if (distinctiveQueryTokens.length === 0) return false;
    const hay = `${c.title} ${c.content}`.toLowerCase();
    return distinctiveQueryTokens.some((tok) => hay.includes(tok));
  });
  if (topUploaded) {
    return {
      answer:
        lang === "am"
          ? `በተጫነው የእውቀት ሰነድ **${topUploaded.title}** መሰረት፡\n\n${topUploaded.content.slice(0, 650)}`
          : `Based on the published knowledge document **${topUploaded.title}**:\n\n${topUploaded.content.slice(0, 650)}`,
      sources: context,
    };
  }

  // Short affirmative continuations ("yes", "አዎ", etc.) without a specific project antecedent stay in the user's language
  if (
    /^(yes|yeah|sure|ok|okay|continue|go on|አዎ|እሺ|نعم|oui|sí|si|ja|好的)$/i.test(qLower) &&
    history.length > 0
  ) {
    const continueReplies: Record<DetectedLang, string> = {
      en: "I can share more details about Siham's education at ASTU, her technical skills, work experience, or specific projects. Which area would you like to explore?",
      am: "ስለ ሲሃም የ ASTU ትምህርት፣ ቴክኒካል ክህሎቶች፣ የስራ ልምድ ወይም ፕሮጀክቶች ተጨማሪ ዝርዝር መረጃ መስጠት እችላለሁ። ስለ የትኛው መስማት ይፈልጋሉ?",
      om: "Waa'ee barnoota Sihaam ASTU, dandeettii teeknikaa, muuxannoo hojii ykn piroojektoota ishee irratti odeeffannoo dabalataa kennuu nan danda'a. Kam ilaaluu barbaaddu?",
      ti: "ብዛዕባ ናይ ሲሃም ትምህርቲ ASTU፣ ቴክኒካዊ ክእለታት፣ ናይ ስራሕ ልምዲ ወይ ፕሮጀክትታት ተወሳኺ ሓበሬታ ክህብ እኽእል እየ። ብዛዕባ ኣየናይ ክትፈልጡ ትደልዩ?",
      ar: "يمكنني مشاركة المزيد من التفاصيل حول دراسة سهام في ASTU أو مهاراتها التقنية أو خبراتها ومشاريعها. أي جانب تود استكشافه؟",
      es: "Puedo compartir más detalles sobre los estudios de Siham en ASTU, sus habilidades técnicas, experiencia o proyectos. ¿Qué tema te gustaría explorar?",
      fr: "Je peux partager plus de détails sur les études de Siham à l'ASTU, ses compétences techniques, son expérience ou ses projets. Quel sujet souhaitez-vous approfondir ?",
      de: "Ich kann gerne weitere Details zu Sihams Studium an der ASTU, ihren Fähigkeiten, ihrer Berufserfahrung oder ihren Projekten teilen. Was möchten Sie näher wissen?",
      zh: "我可以为您介绍更多关于 Siham 在 ASTU 的学习情况、技术能力、工作经历或开发项目。您想了解哪一方面？",
    };
    return {
      answer: continueReplies[lang] || continueReplies.en,
      sources: context,
    };
  }

  const unavailableReplies: Record<DetectedLang, string> = {
    en: "That information is not available in Siham's published portfolio. I can answer questions about her verified background, technical skills, published projects, education at ASTU, or contact details.",
    am: "ይህ መረጃ በሲሃም የታተመ ፖርትፎሊዮ ውስጥ አልተገኘም። ስለ የስራ ልምዷ፣ ቴክኒካል ክህሎቶቿ፣ የታተሙ ፕሮጀክቶቿ፣ የ ASTU ትምህርቷ ወይም የመገኛ አድራሻዋ ልረዳዎ እችላለሁ።",
    om: "Odeeffannoon kun poortifooliyoo Sihaam ifatti maxxanfame keessa hin jiru. Waa'ee muuxannoo hojii, dandeettii teeknikaa, piroojektoota, barnoota ASTU ykn teessoo quunnamtii ishee gaafachuu dandeessu.",
    ti: "እዚ ሓበሬታ ኣብ ናይ ሲሃም ዝተሓትመ ፖርትፎሊዮ ኣይተረኽበን። ብዛዕባ ናይ ስራሕ ልምዳ፣ ክእለታታ፣ ፕሮጀክታታ ወይ ASTU ትምህርታ ክምልስ እኽእል እየ።",
    ar: "هذه المعلومات غير متوفرة في الملف المنشور لسهام. يمكنني الإجابة عن أسئلتك حول خبراتها الموثقة ومهاراتها التقنية ومشاريعها المنشورة وتعليمها في جامعة ASTU.",
    es: "Esa información no está disponible en el portafolio publicado de Siham. Puedo responder sobre su experiencia verificada, habilidades técnicas, proyectos publicados o estudios en ASTU.",
    fr: "Cette information n'est pas disponible dans le portfolio publié de Siham. Je peux répondre aux questions sur son expérience vérifiée, ses compétences, ses projets publiés ou ses études à l'ASTU.",
    de: "Diese Information ist in Sihams veröffentlichtem Portfolio nicht verfügbar. Ich kann Fragen zu ihrer Berufserfahrung, ihren technischen Fähigkeiten, Projekten oder ihrem Studium an der ASTU beantworten.",
    zh: "Siham 已公开发布的作品集中未包含该信息。我可以为您解答关于她的工作经历、技术技能、已发布项目或 ASTU 教育背景的问题。",
  };

  return {
    answer: unavailableReplies[lang] || unavailableReplies.en,
    sources: [],
  };
}
