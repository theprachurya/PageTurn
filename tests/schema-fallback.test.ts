import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isConstraintMismatchError,
  isMissingSchemaError,
} from "../src/lib/supabase/schema-fallback";
import { withViewTransition } from "../src/lib/ui/view-transition";

describe("Supabase schema fallback helpers", () => {
  it("recognizes PostgREST and PostgreSQL missing table or column errors", () => {
    assert.equal(isMissingSchemaError({ code: "42P01" }), true);
    assert.equal(isMissingSchemaError({ code: "42703" }), true);
    assert.equal(isMissingSchemaError({ code: "PGRST204" }), true);
    assert.equal(isMissingSchemaError({ code: "PGRST205" }), true);
    assert.equal(
      isMissingSchemaError({ message: 'column profiles.handle does not exist' }),
      true
    );
    assert.equal(
      isMissingSchemaError({ message: "Could not find the 'reading_clubs' table in the schema cache" }),
      true
    );
    assert.equal(isMissingSchemaError({ code: "23505", message: "duplicate key" }), false);
    assert.equal(isMissingSchemaError(null), false);
  });

  it("recognizes check constraint and enum mismatch errors for legacy schemas", () => {
    assert.equal(isConstraintMismatchError({ code: "23514" }), true);
    assert.equal(isConstraintMismatchError({ code: "22P02" }), true);
    assert.equal(isConstraintMismatchError({ code: "42P01" }), false);
  });
});

describe("View transition helper", () => {
  it("runs the state callback safely in Node SSR without window or document", () => {
    let executed = false;
    withViewTransition(() => {
      executed = true;
    });
    assert.equal(executed, true);
  });
});
