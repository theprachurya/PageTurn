export type ColorSchemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "color-scheme";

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

export function applyColorScheme(pref: ColorSchemePreference): void {
  if (typeof document === "undefined") return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = pref === "system" ? "light dark" : pref;
  if (meta) {
    meta.setAttribute("content", content);
  }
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
