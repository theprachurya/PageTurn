/**
 * Wraps DOM state transitions in document.startViewTransition when supported
 * and when the reader has not requested reduced motion.
 */
export function withViewTransition(update: () => void): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    update();
    return;
  }

  const prefersReduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const startVT = (
    document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    }
  ).startViewTransition;

  if (prefersReduced || typeof startVT !== "function") {
    update();
    return;
  }

  try {
    startVT.call(document, update);
  } catch {
    update();
  }
}
