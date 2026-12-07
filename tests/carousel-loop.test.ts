import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeCopiesPerSide,
  computeNormalizationShift,
  findNearestCopyDomIndex,
  isInfiniteLoopActive,
  resolveCarouselStep,
  toCanonicalDomIndex,
  toLogicalIndex,
} from "../src/lib/ui/carousel-loop";

describe("carousel infinite loop helpers", () => {
  it("activates infinite cloning only when looping with at least three slides", () => {
    assert.equal(isInfiniteLoopActive(false, 5), false);
    assert.equal(isInfiniteLoopActive(true, 1), false);
    assert.equal(isInfiniteLoopActive(true, 2), false);
    assert.equal(isInfiniteLoopActive(true, 3), true);
    assert.equal(isInfiniteLoopActive(true, 8), true);
  });

  it("computes enough buffer copies per side for narrow and wide viewports", () => {
    assert.equal(computeCopiesPerSide(2, 480, 1200), 0);
    assert.equal(computeCopiesPerSide(5, 0, 0), 2);
    assert.equal(computeCopiesPerSide(8, 0, 0), 1);
    assert.equal(computeCopiesPerSide(3, 720, 1216), 3);
    assert.equal(computeCopiesPerSide(5, 1350, 1184), 2);
    assert.equal(computeCopiesPerSide(10, 2400, 1216), 1);
  });

  it("maps DOM indices across clones and canonical copy cleanly", () => {
    assert.equal(toLogicalIndex(-1, 5), 4);
    assert.equal(toLogicalIndex(14, 5), 4);
    assert.equal(toLogicalIndex(15, 5), 0);
    assert.equal(toCanonicalDomIndex(2, 5, 2), 12);
  });

  it("chooses the nearest cyclic copy when controlled index wraps across ends", () => {
    // At canonical[0] (domIdx 10 with 5 items and 2 copies/side), moving to logical 4 picks prefix[4] (domIdx 9)
    assert.equal(findNearestCopyDomIndex(10, 4, 5, 2), 9);
    // At canonical[4] (domIdx 14), moving to logical 0 picks suffix[0] (domIdx 15)
    assert.equal(findNearestCopyDomIndex(14, 0, 5, 2), 15);
    // When equidistant, prefers canonical copy
    assert.equal(findNearestCopyDomIndex(12, 2, 5, 2), 12);
  });

  it("computes zero shift inside canonical copy and exact stride shifts from clones", () => {
    // 5 items, 2 copies/side -> canonical is copy 2 (domIdx 10..14), stride = 1200
    assert.equal(computeNormalizationShift(10, 5, 2, 1200), 0);
    assert.equal(computeNormalizationShift(14, 5, 2, 1200), 0);
    // Settled in suffix copy 3 (domIdx 15) -> shift left by 1200
    assert.equal(computeNormalizationShift(15, 5, 2, 1200), -1200);
    // Settled in prefix copy 1 (domIdx 9) -> shift right by 1200
    assert.equal(computeNormalizationShift(9, 5, 2, 1200), 1200);
    // Settled two copies ahead in copy 4 (domIdx 21) -> shift left by 2400
    assert.equal(computeNormalizationShift(21, 5, 2, 1200), -2400);
  });

  it("steps seamlessly past canonical ends and resets when rapid clicks reach outer copies", () => {
    // Stepping next from canonical[4] (domIdx 14) advances smoothly into suffix[0] (domIdx 15)
    const forwardWrap = resolveCarouselStep({
      baseDomIndex: 14,
      direction: 1,
      itemCount: 5,
      copiesPerSide: 2,
      isInfinite: true,
      loop: true,
    });
    assert.equal(forwardWrap.targetDomIndex, 15);
    assert.equal(forwardWrap.logicalIndex, 0);
    assert.equal(forwardWrap.requiresCanonicalReset, false);

    // Stepping prev from canonical[0] (domIdx 10) moves smoothly into prefix[4] (domIdx 9)
    const backwardWrap = resolveCarouselStep({
      baseDomIndex: 10,
      direction: -1,
      itemCount: 5,
      copiesPerSide: 2,
      isInfinite: true,
      loop: true,
    });
    assert.equal(backwardWrap.targetDomIndex, 9);
    assert.equal(backwardWrap.logicalIndex, 4);
    assert.equal(backwardWrap.requiresCanonicalReset, false);

    // Rapid clicks reaching the outermost copy (copy 3 end, domIdx 19 -> 20 in copy 4) trigger canonical reset
    const rapidForward = resolveCarouselStep({
      baseDomIndex: 19,
      direction: 1,
      itemCount: 5,
      copiesPerSide: 2,
      isInfinite: true,
      loop: true,
    });
    assert.equal(rapidForward.requiresCanonicalReset, true);
    assert.equal(rapidForward.resetToDomIndex, 14);
    assert.equal(rapidForward.targetDomIndex, 15);
    assert.equal(rapidForward.logicalIndex, 0);
  });

  it("supports finite and 2-item loop fallback when infinite cloning is inactive", () => {
    const twoItemWrap = resolveCarouselStep({
      baseDomIndex: 1,
      direction: 1,
      itemCount: 2,
      copiesPerSide: 0,
      isInfinite: false,
      loop: true,
    });
    assert.equal(twoItemWrap.targetDomIndex, 0);
    assert.equal(twoItemWrap.logicalIndex, 0);

    const finiteStop = resolveCarouselStep({
      baseDomIndex: 4,
      direction: 1,
      itemCount: 5,
      copiesPerSide: 0,
      isInfinite: false,
      loop: false,
    });
    assert.equal(finiteStop.targetDomIndex, 4);
    assert.equal(finiteStop.logicalIndex, 4);
  });
});
