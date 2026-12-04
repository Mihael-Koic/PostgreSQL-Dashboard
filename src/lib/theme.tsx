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

export type Theme = "dark" | "light";
export const ACCENT_COLORS = ["orange", "green", "blue", "purple", "rose"] as const;
export type AccentColor = (typeof ACCENT_COLORS)[number];

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  accentColor: AccentColor;
  setAccentColor: (color: AccentColor) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const THEME_STORAGE_KEY = "pgm_theme";
export const ACCENT_STORAGE_KEY = "pgm_accent_color";

function isAccentColor(value: string | undefined): value is AccentColor {
  return ACCENT_COLORS.some((color) => color === value);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [accentColor, setAccentColorState] = useState<AccentColor>("orange");

  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    if (current === "light" || current === "dark") {
      setThemeState(current);
      return;
    }

    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") {
      setThemeState(stored);
      document.documentElement.dataset.theme = stored;
    }
  }, []);

  useEffect(() => {
    const current = document.documentElement.dataset.accent;
    if (isAccentColor(current)) {
      setAccentColorState(current);
      return;
    }

    const stored = window.localStorage.getItem(ACCENT_STORAGE_KEY) ?? undefined;
    if (isAccentColor(stored)) {
      setAccentColorState(stored);
      document.documentElement.dataset.accent = stored;
    }
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [setTheme, theme]);

  const setAccentColor = useCallback((next: AccentColor) => {
    setAccentColorState(next);
    document.documentElement.dataset.accent = next;
    window.localStorage.setItem(ACCENT_STORAGE_KEY, next);
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme, accentColor, setAccentColor }),
    [accentColor, setAccentColor, setTheme, theme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider.");
  }

  return context;
}
