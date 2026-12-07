"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  applyColorScheme,
  getResolvedColorScheme,
  getStoredColorScheme,
  getStoredUiFont,
  subscribeColorScheme,
  subscribeUiFont,
  applyUiFont,
  type ColorSchemePreference,
  type ResolvedTheme,
  type UiFontPreference,
} from "@/lib/theme";

export interface ThemeContextValue {
  theme: ColorSchemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ColorSchemePreference) => void;
  uiFont: UiFontPreference;
  setUiFont: (font: UiFontPreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const getThemeServerSnapshot = (): ColorSchemePreference => "system";
const getResolvedThemeSnapshot = (): ResolvedTheme => getResolvedColorScheme();
const getResolvedThemeServerSnapshot = (): ResolvedTheme => "light";
const getUiFontServerSnapshot = (): UiFontPreference => "sans";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeColorScheme,
    getStoredColorScheme,
    getThemeServerSnapshot
  );

  const resolvedTheme = useSyncExternalStore(
    subscribeColorScheme,
    getResolvedThemeSnapshot,
    getResolvedThemeServerSnapshot
  );

  const uiFont = useSyncExternalStore(
    subscribeUiFont,
    getStoredUiFont,
    getUiFontServerSnapshot
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "light" || theme === "dark" || theme === "sepia") {
      if (root.dataset.theme !== theme) {
        applyColorScheme(theme);
      }
    } else if (root.dataset.theme !== undefined) {
      applyColorScheme("system");
    }

    if (root.dataset.uiFont !== uiFont) {
      root.dataset.uiFont = uiFont;
    }
  }, [theme, uiFont]);

  const setTheme = useCallback((nextTheme: ColorSchemePreference) => {
    applyColorScheme(nextTheme);
  }, []);

  const setUiFont = useCallback((nextFont: UiFontPreference) => {
    applyUiFont(nextFont);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      uiFont,
      setUiFont,
    }),
    [theme, resolvedTheme, setTheme, uiFont, setUiFont]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
