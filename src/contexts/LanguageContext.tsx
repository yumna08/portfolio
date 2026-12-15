"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  LANGUAGES,
  translations,
  type Language,
  type LanguageOption,
} from "@/data/translations";

export { LANGUAGES, translations, type Language, type LanguageOption };

const STORAGE_KEY = "portfolio_language";
const DEFAULT_LANGUAGE: Language = "en";

type TranslationNode = string | readonly string[] | { readonly [key: string]: TranslationNode };

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  currentLanguageOption: LanguageOption;
  t: (path: string) => string;
  tList: (path: string) => string[];
  dir: "ltr" | "rtl";
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);
const listeners = new Set<() => void>();

function isLanguage(value: string | null): value is Language {
  return Boolean(value && LANGUAGES.some((item) => item.code === value));
}

function subscribeLanguage(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getLanguageSnapshot(): Language {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (isLanguage(saved)) return saved;

  const navLang = navigator.language.split("-")[0] ?? null;
  return isLanguage(navLang) ? navLang : DEFAULT_LANGUAGE;
}

function getServerLanguageSnapshot(): Language {
  return DEFAULT_LANGUAGE;
}

function subscribeNoop() {
  return () => {};
}

function resolveTranslationNode(root: TranslationNode, path: string): TranslationNode | undefined {
  let current: TranslationNode | undefined = root;
  for (const key of path.split(".")) {
    if (current && typeof current === "object" && !Array.isArray(current) && key in current) {
      current = (current as Record<string, TranslationNode>)[key];
    } else {
      return undefined;
    }
  }
  return current;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const language = useSyncExternalStore(
    subscribeLanguage,
    getLanguageSnapshot,
    getServerLanguageSnapshot,
  );
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  const currentLanguageOption = useMemo(
    () => LANGUAGES.find((l) => l.code === language) || LANGUAGES[0],
    [language],
  );

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.lang = currentLanguageOption.code;
    document.documentElement.dir = currentLanguageOption.dir;
  }, [currentLanguageOption, mounted]);

  const setLanguage = useCallback((lang: Language) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, lang);
      const opt = LANGUAGES.find((l) => l.code === lang);
      if (opt) {
        document.documentElement.lang = opt.code;
        document.documentElement.dir = opt.dir;
      }
      listeners.forEach((listener) => listener());
    }
  }, []);

  const lookup = useCallback(
    (path: string): TranslationNode | undefined => {
      const langTree = (translations[language] || translations.en) as TranslationNode;
      return (
        resolveTranslationNode(langTree, path) ??
        resolveTranslationNode(translations.en as TranslationNode, path)
      );
    },
    [language],
  );

  const t = useCallback(
    (path: string): string => {
      const value = lookup(path);
      return typeof value === "string" ? value : path;
    },
    [lookup],
  );

  const tList = useCallback(
    (path: string): string[] => {
      const value = lookup(path);
      return Array.isArray(value) ? [...value] : [];
    },
    [lookup],
  );

  const value = useMemo<LanguageContextType>(
    () => ({
      language,
      setLanguage,
      currentLanguageOption,
      t,
      tList,
      dir: currentLanguageOption.dir,
    }),
    [language, setLanguage, currentLanguageOption, t, tList],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
