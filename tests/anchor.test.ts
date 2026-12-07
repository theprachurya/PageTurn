import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculateAnchorPosition, type AnchorRect } from "../src/lib/ui/anchor";

const box: AnchorRect = {
  top: 120,
  right: 220,
  bottom: 140,
  left: 180,
  width: 40,
  height: 20,
};

describe("anchor positioning", () => {
  it("places below the anchor when there is room", () => {
    const position = calculateAnchorPosition(box, { width: 160, height: 100 }, { width: 600, height: 500 });

    assert.equal(position.placement, "bottom");
    assert.equal(position.left, 120);
    assert.equal(position.top, 148);
  });

  it("flips above when the preferred side is blocked", () => {
    const position = calculateAnchorPosition(
      { ...box, top: 420, bottom: 440 },
      { width: 180, height: 120 },
      { width: 600, height: 500 }
    );

    assert.equal(position.placement, "top");
    assert.equal(position.top, 292);
  });

  it("flips a side placement when the preferred edge is blocked", () => {
    const position = calculateAnchorPosition(
      { ...box, left: 8, right: 28 },
      { width: 140, height: 100 },
      { width: 500, height: 400 },
      { placement: "left" }
    );

    assert.equal(position.placement, "right");
    assert.equal(position.left, 36);
  });

  it("clamps at the viewport corner while keeping the requested side", () => {
    const position = calculateAnchorPosition(
      { top: 4, right: 24, bottom: 24, left: 4, width: 20, height: 20 },
      { width: 180, height: 100 },
      { width: 240, height: 180 },
      { placement: "top" }
    );

    assert.equal(position.placement, "right");
    assert.equal(position.left, 32);
    assert.equal(position.top, 12);
  });

  it("limits content dimensions when the viewport is smaller than the slip", () => {
    const position = calculateAnchorPosition(
      { top: 2, right: 20, bottom: 12, left: 10, width: 10, height: 10 },
      { width: 400, height: 300 },
      { width: 100, height: 80 },
      { padding: 12 }
    );

    assert.equal(position.maxWidth, 76);
    assert.equal(position.maxHeight, 56);
    assert.ok(position.left >= 12);
    assert.ok(position.top >= 12);
    assert.ok(position.left <= 24);
    assert.ok(position.top <= 24);
  });
});
