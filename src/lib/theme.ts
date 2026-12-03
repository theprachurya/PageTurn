export type ColorSchemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "color-scheme";
const THEME_OVERRIDE_ATTR = "data-pt-theme-override";

export function getThemeColor(resolved: "light" | "dark"): string {
  return resolved === "dark" ? "#12100e" : "#f6f1e7";
}

export function getStoredColorScheme(): ColorSchemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === "light" || val === "dark") return val;
  } catch {
    // Storage unavailable
  }
  return "system";
}

export function getResolvedColorScheme(pref?: ColorSchemePreference): "light" | "dark" {
  const active = pref ?? getStoredColorScheme();
  if (active === "light" || active === "dark") return active;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function syncThemeColorMeta(pref: ColorSchemePreference): void {
  if (typeof document === "undefined" || !document.head) return;

  if (pref === "light" || pref === "dark") {
    const color = getThemeColor(pref);
    let overrideMeta =
      document.querySelector<HTMLMetaElement>(`meta[name="theme-color"][${THEME_OVERRIDE_ATTR}="true"]`) ??
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');

    if (!overrideMeta) {
      overrideMeta = document.createElement("meta");
      overrideMeta.name = "theme-color";
      overrideMeta.setAttribute(THEME_OVERRIDE_ATTR, "true");
      const firstThemeMeta = document.querySelector('meta[name="theme-color"]');
      if (firstThemeMeta && firstThemeMeta.parentNode) {
        firstThemeMeta.parentNode.insertBefore(overrideMeta, firstThemeMeta);
      } else {
        document.head.appendChild(overrideMeta);
      }
    }
    overrideMeta.content = color;
    return;
  }

  const overrideMeta = document.querySelector<HTMLMetaElement>(
    `meta[name="theme-color"][${THEME_OVERRIDE_ATTR}="true"]`
  );
  if (overrideMeta) {
    overrideMeta.remove();
  }

  const mediaMetas = document.querySelectorAll('meta[name="theme-color"][media]');
  if (mediaMetas.length === 0) {
    const resolvedColor = getThemeColor(getResolvedColorScheme("system"));
    let fallbackMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!fallbackMeta) {
      fallbackMeta = document.createElement("meta");
      fallbackMeta.name = "theme-color";
      document.head.appendChild(fallbackMeta);
    }
    fallbackMeta.content = resolvedColor;
  }
}

export function applyColorScheme(pref: ColorSchemePreference): void {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  if (pref === "light" || pref === "dark") {
    root.dataset.theme = pref;
  } else {
    delete root.dataset.theme;
  }

  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = pref === "system" ? "light dark" : pref;
  if (meta) {
    meta.setAttribute("content", content);
  }

  syncThemeColorMeta(pref);

  try {
    if (pref === "system") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, pref);
    }
  } catch {
    // Ignore storage errors when blocked
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("pageturn:color-scheme", { detail: pref }));
  }
}

export function subscribeColorScheme(onChange: (pref: ColorSchemePreference) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      onChange(getStoredColorScheme());
    }
  };

  const handleCustom = () => {
    onChange(getStoredColorScheme());
  };

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const handleMedia = () => {
    if (getStoredColorScheme() === "system") {
      onChange("system");
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener("pageturn:color-scheme", handleCustom);
  media.addEventListener("change", handleMedia);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener("pageturn:color-scheme", handleCustom);
    media.removeEventListener("change", handleMedia);
  };
}
