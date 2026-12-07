export type RouteClassification = "protected" | "auth-entry" | "public";

const PROTECTED_PREFIXES = [
  "/shelf",
  "/home",
  "/library",
  "/book",
  "/read",
  "/studio",
  "/chronicle",
  "/clubs",
  "/highlights",
  "/history",
  "/stats",
  "/profile",
  "/settings",
] as const;

const AUTH_ENTRY_PATHS = ["/", "/login", "/register"] as const;

export function classifyRoute(pathname: string): RouteClassification {
  if (AUTH_ENTRY_PATHS.includes(pathname as (typeof AUTH_ENTRY_PATHS)[number])) {
    return "auth-entry";
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  return isProtected ? "protected" : "public";
}
