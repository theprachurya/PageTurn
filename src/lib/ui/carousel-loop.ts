export interface CarouselStepInput {
  baseDomIndex: number;
  direction: -1 | 1;
  itemCount: number;
  copiesPerSide: number;
  isInfinite: boolean;
  loop: boolean;
}

export interface CarouselStepResult {
  targetDomIndex: number;
  logicalIndex: number;
  requiresCanonicalReset: boolean;
  resetFromDomIndex: number;
  resetToDomIndex: number;
}

/**
 * Infinite cyclic DOM cloning activates when looping is enabled and at least
 * three slides are present, avoiding visual duplication for one or two items.
 */
export function isInfiniteLoopActive(loop: boolean, itemCount: number): boolean {
  return loop && itemCount >= 3;
}

/**
 * Computes how many buffer copies to render on each side of the canonical copy
 * so continuous scrolling and dragging have ample runway at any viewport width.
 */
export function computeCopiesPerSide(
  itemCount: number,
  cycleWidth: number,
  viewportWidth: number
): number {
  if (itemCount < 3) return 0;
  if (cycleWidth <= 0 || viewportWidth <= 0) {
    return itemCount <= 6 ? 2 : 1;
  }
  const needed = Math.ceil((viewportWidth * 1.5) / cycleWidth);
  return Math.max(1, Math.min(4, needed));
}

/**
 * Normalizes any DOM slide index (including negative or cloned indices) into
 * the canonical range `[0, itemCount - 1]`.
 */
export function toLogicalIndex(domIndex: number, itemCount: number): number {
  if (itemCount <= 0) return 0;
  return ((domIndex % itemCount) + itemCount) % itemCount;
}

/**
 * Maps a logical slide index into the canonical middle copy inside the track.
 */
export function toCanonicalDomIndex(
  logicalIndex: number,
  itemCount: number,
  copiesPerSide: number
): number {
  if (itemCount <= 0) return 0;
  const logical = toLogicalIndex(logicalIndex, itemCount);
  return Math.max(0, copiesPerSide) * itemCount + logical;
}

/**
 * Finds the rendered copy of `targetLogicalIndex` closest to `currentDomIndex`
 * so controlled external updates scroll via the shortest cyclic direction.
 */
export function findNearestCopyDomIndex(
  currentDomIndex: number,
  targetLogicalIndex: number,
  itemCount: number,
  copiesPerSide: number
): number {
  if (itemCount <= 0) return 0;
  const logical = toLogicalIndex(targetLogicalIndex, itemCount);
  if (copiesPerSide <= 0) return logical;

  const totalCopies = copiesPerSide * 2 + 1;
  let bestDomIndex = copiesPerSide * itemCount + logical;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let copy = 0; copy < totalCopies; copy += 1) {
    const candidate = copy * itemCount + logical;
    const distance = Math.abs(candidate - currentDomIndex);
    const currentCopyDist = Math.abs(copy - copiesPerSide);
    const bestCopyDist = Math.abs(Math.floor(bestDomIndex / itemCount) - copiesPerSide);

    if (distance < bestDistance || (distance === bestDistance && currentCopyDist < bestCopyDist)) {
      bestDistance = distance;
      bestDomIndex = candidate;
    }
  }

  return bestDomIndex;
}

/**
 * Calculates the horizontal scrollLeft shift needed to silently normalize a
 * settled clone position back onto the matching slide in the canonical copy.
 */
export function computeNormalizationShift(
  nearestDomIndex: number,
  itemCount: number,
  copiesPerSide: number,
  cycleStride: number
): number {
  if (itemCount <= 0 || copiesPerSide <= 0 || cycleStride <= 0) return 0;
  const totalCopies = copiesPerSide * 2 + 1;
  const clampedDom = Math.max(0, Math.min(totalCopies * itemCount - 1, nearestDomIndex));
  const copyIndex = Math.floor(clampedDom / itemCount);
  if (copyIndex === copiesPerSide) return 0;
  return (copiesPerSide - copyIndex) * cycleStride;
}

/**
 * Resolves the next target DOM index for Previous (-1) / Next (+1) controls.
 * When rapid stepping approaches the outermost buffer copy, signals a silent
 * reset back to the canonical copy before advancing so endless clicks never stall.
 */
export function resolveCarouselStep({
  baseDomIndex,
  direction,
  itemCount,
  copiesPerSide,
  isInfinite,
  loop,
}: CarouselStepInput): CarouselStepResult {
  if (itemCount <= 0) {
    return {
      targetDomIndex: 0,
      logicalIndex: 0,
      requiresCanonicalReset: false,
      resetFromDomIndex: 0,
      resetToDomIndex: 0,
    };
  }

  if (!isInfinite) {
    const clampedBase = Math.max(0, Math.min(itemCount - 1, baseDomIndex));
    const next = loop
      ? toLogicalIndex(clampedBase + direction, itemCount)
      : Math.max(0, Math.min(itemCount - 1, clampedBase + direction));
    return {
      targetDomIndex: next,
      logicalIndex: next,
      requiresCanonicalReset: false,
      resetFromDomIndex: clampedBase,
      resetToDomIndex: clampedBase,
    };
  }

  const totalSlides = (copiesPerSide * 2 + 1) * itemCount;
  const safeMin = itemCount;
  const safeMax = totalSlides - itemCount - 1;
  const rawNext = baseDomIndex + direction;

  if (rawNext >= safeMin && rawNext <= safeMax) {
    return {
      targetDomIndex: rawNext,
      logicalIndex: toLogicalIndex(rawNext, itemCount),
      requiresCanonicalReset: false,
      resetFromDomIndex: baseDomIndex,
      resetToDomIndex: baseDomIndex,
    };
  }

  const resetToDomIndex = toCanonicalDomIndex(
    toLogicalIndex(baseDomIndex, itemCount),
    itemCount,
    copiesPerSide
  );
  const targetDomIndex = resetToDomIndex + direction;

  return {
    targetDomIndex,
    logicalIndex: toLogicalIndex(targetDomIndex, itemCount),
    requiresCanonicalReset: true,
    resetFromDomIndex: baseDomIndex,
    resetToDomIndex,
  };
}
