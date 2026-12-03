export type AnchorPlacement = "auto" | "top" | "bottom" | "left" | "right";
export type ResolvedAnchorPlacement = Exclude<AnchorPlacement, "auto">;

export interface AnchorRect {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
}

export interface AnchorSize {
  width: number;
  height: number;
}

export interface AnchorViewport {
  width: number;
  height: number;
}

export interface AnchorPositionOptions {
  placement?: AnchorPlacement;
  gap?: number;
  padding?: number;
}

export interface AnchorPosition {
  left: number;
  top: number;
  placement: ResolvedAnchorPlacement;
  maxWidth: number;
  maxHeight: number;
}

interface Candidate {
  left: number;
  top: number;
  placement: ResolvedAnchorPlacement;
  overflow: number;
}

const DEFAULT_GAP = 8;
const DEFAULT_PADDING = 12;

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

function getCandidate(
  placement: ResolvedAnchorPlacement,
  anchor: AnchorRect,
  size: AnchorSize,
  gap: number,
  padding: number,
  viewport: AnchorViewport
): Candidate {
  let left: number;
  let top: number;

  switch (placement) {
    case "top":
      left = anchor.left + anchor.width / 2 - size.width / 2;
      top = anchor.top - size.height - gap;
      break;
    case "left":
      left = anchor.left - size.width - gap;
      top = anchor.top + anchor.height / 2 - size.height / 2;
      break;
    case "right":
      left = anchor.right + gap;
      top = anchor.top + anchor.height / 2 - size.height / 2;
      break;
    default:
      left = anchor.left + anchor.width / 2 - size.width / 2;
      top = anchor.bottom + gap;
      break;
  }

  const minLeft = padding;
  const minTop = padding;
  const maxLeft = viewport.width - padding - size.width;
  const maxTop = viewport.height - padding - size.height;
  const overflow =
    Math.max(0, minLeft - left) +
    Math.max(0, left - maxLeft) +
    Math.max(0, minTop - top) +
    Math.max(0, top - maxTop);

  return { left, top, placement, overflow };
}

function placementsFor(placement: AnchorPlacement): ResolvedAnchorPlacement[] {
  switch (placement) {
    case "top":
      return ["top", "bottom", "right", "left"];
    case "left":
      return ["left", "right", "bottom", "top"];
    case "right":
      return ["right", "left", "bottom", "top"];
    case "auto":
    case "bottom":
    default:
      return ["bottom", "top", "right", "left"];
  }
}

export function calculateAnchorPosition(
  anchor: AnchorRect,
  floating: AnchorSize,
  viewport: AnchorViewport,
  options: AnchorPositionOptions = {}
): AnchorPosition {
  const gap = Math.max(0, options.gap ?? DEFAULT_GAP);
  const padding = Math.max(0, options.padding ?? DEFAULT_PADDING);
  const maxWidth = Math.max(0, viewport.width - padding * 2);
  const maxHeight = Math.max(0, viewport.height - padding * 2);
  const size = {
    width: Math.min(Math.max(0, floating.width), maxWidth),
    height: Math.min(Math.max(0, floating.height), maxHeight),
  };
  const candidates = placementsFor(options.placement ?? "bottom").map((placement) =>
    getCandidate(placement, anchor, size, gap, padding, viewport)
  );
  const best = candidates.find((candidate) => candidate.overflow === 0) ??
    candidates.reduce((lowest, candidate) =>
      candidate.overflow < lowest.overflow ? candidate : lowest
    );

  return {
    left: clamp(best.left, padding, viewport.width - padding - size.width),
    top: clamp(best.top, padding, viewport.height - padding - size.height),
    placement: best.placement,
    maxWidth,
    maxHeight,
  };
}
