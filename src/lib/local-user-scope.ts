export const LOCAL_USER_SCOPE_EVENT = "pageturn:local-user-scope-changed";

let activeUserId: string | null = null;

export function setLocalUserScope(userId: string | null): void {
  const normalized = typeof userId === "string" ? userId.trim() || null : null;
  if (activeUserId === normalized) return;

  activeUserId = normalized;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(LOCAL_USER_SCOPE_EVENT));
  }
}

export function getLocalUserScope(): string | null {
  return activeUserId;
}

export function getUserScopedStorageKey(baseKey: string): string | null {
  if (!activeUserId) return null;
  return `${baseKey}:${encodeURIComponent(activeUserId)}`;
}
