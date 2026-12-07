import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { classifyRoute } from "../src/lib/supabase/routes";

describe("Supabase route classification", () => {
  it("classifies public auth entry routes", () => {
    assert.equal(classifyRoute("/"), "auth-entry");
    assert.equal(classifyRoute("/login"), "auth-entry");
    assert.equal(classifyRoute("/register"), "auth-entry");
  });

  it("classifies protected authenticated workspace routes", () => {
    const paths = [
      "/shelf",
      "/home",
      "/library",
      "/book/abc-123",
      "/read/abc-123",
      "/studio",
      "/chronicle",
      "/clubs",
      "/highlights",
      "/history",
      "/stats",
      "/profile",
      "/settings",
    ];
    for (const p of paths) {
      assert.equal(classifyRoute(p), "protected", `expected ${p} to be protected`);
    }
  });

  it("classifies callback and static public routes as public", () => {
    assert.equal(classifyRoute("/auth/callback"), "public");
    assert.equal(classifyRoute("/manifest.webmanifest"), "public");
  });
});
