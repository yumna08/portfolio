"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type PortfolioTheme = "ticket" | "classic";

const STORAGE_KEY = "portfolio-theme";
const DEFAULT_THEME: PortfolioTheme = "ticket";

type ThemeContextValue = {
  theme: PortfolioTheme;
  setTheme: (theme: PortfolioTheme) => void;
  toggleTheme: () => void;
  mounted: boolean;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isTheme(value: string | null): value is PortfolioTheme {
  return value === "ticket" || value === "classic";
}

function applyThemeAttribute(theme: PortfolioTheme) {
  document.documentElement.setAttribute("data-theme", theme);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<PortfolioTheme>(DEFAULT_THEME);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const next = isTheme(stored) ? stored : DEFAULT_THEME;
    setThemeState(next);
    applyThemeAttribute(next);
    setMounted(true);
  }, []);

  const setTheme = useCallback((next: PortfolioTheme) => {
    setThemeState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    applyThemeAttribute(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      const next: PortfolioTheme = current === "ticket" ? "classic" : "ticket";
      window.localStorage.setItem(STORAGE_KEY, next);
      applyThemeAttribute(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme, mounted }),
    [theme, setTheme, toggleTheme, mounted],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
