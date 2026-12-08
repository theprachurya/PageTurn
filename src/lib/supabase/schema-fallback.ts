export interface SupabaseErrorLike {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
}

const MISSING_SCHEMA_CODES = new Set(["42703", "42P01", "PGRST204", "PGRST205"]);

/**
 * Identifies Postgres / PostgREST errors caused by querying tables or columns
 * defined in v2 migrations that have not been applied to the active database yet.
 */
export function isMissingSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as SupabaseErrorLike;
  if (err.code && MISSING_SCHEMA_CODES.has(err.code)) {
    return true;
  }
  const msg = (err.message ?? "").toLowerCase();
  return (
    msg.includes("does not exist") ||
    msg.includes("could not find the") ||
    msg.includes("schema cache")
  );
}

/**
 * Identifies check constraint violations (e.g., 'dnf' status on an un-migrated v1 ENUM).
 */
export function isConstraintMismatchError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as SupabaseErrorLike;
  return err.code === "23514" || err.code === "22P02";
}
