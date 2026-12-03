"use client";

import {
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import {
  calculateAnchorPosition,
  type AnchorPlacement,
  type AnchorPosition,
  type AnchorRect,
} from "@/lib/ui/anchor";

export interface SlipProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchor?: Element | null;
  anchorRect?: AnchorRect | DOMRectReadOnly | null;
  placement?: AnchorPlacement;
  dismissOnOutsideClick?: boolean;
  dismissOnScroll?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  className?: string;
  children: ReactNode;
}

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

function toAnchorRect(
  anchor: Element | null | undefined,
  anchorRect: AnchorRect | DOMRectReadOnly | null | undefined
): AnchorRect | null {
  if (anchorRect) {
    return {
      top: anchorRect.top,
      right: anchorRect.right,
      bottom: anchorRect.bottom,
      left: anchorRect.left,
      width: anchorRect.width,
      height: anchorRect.height,
    };
  }

  if (!anchor) return null;
  const rect = anchor.getBoundingClientRect();
  return {
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    left: rect.left,
    width: rect.width,
    height: rect.height,
  };
}

export function Slip({
  open,
  onOpenChange,
  anchor,
  anchorRect,
  placement = "bottom",
  dismissOnOutsideClick = true,
  dismissOnScroll = true,
  ariaLabel,
  ariaLabelledBy,
  className,
  children,
}: SlipProps) {
  const slipRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const [position, setPosition] = useState<AnchorPosition | null>(null);
  const anchorId = useId().replace(/:/g, "");
  const cssAnchorName = `--pt-slip-${anchorId}`;
  const cssAnchorTarget =
    !!anchor &&
    !anchorRect &&
    typeof HTMLElement !== "undefined" &&
    anchor instanceof HTMLElement &&
    typeof CSS !== "undefined" &&
    CSS.supports("anchor-name", cssAnchorName) &&
    CSS.supports("position-anchor", cssAnchorName);

  useIsomorphicLayoutEffect(() => {
    const slip = slipRef.current;
    if (!open || !slip) return;

    const previouslyFocused = document.activeElement;
    returnFocusRef.current =
      previouslyFocused instanceof HTMLElement ? previouslyFocused : null;

    let previousAnchorName: string | null = null;
    if (cssAnchorTarget && anchor instanceof HTMLElement) {
      previousAnchorName = anchor.style.getPropertyValue("anchor-name");
      anchor.style.setProperty(
        "anchor-name",
        [previousAnchorName, cssAnchorName].filter(Boolean).join(" ")
      );
      slip.style.setProperty("position-anchor", cssAnchorName);
      const areas: Record<AnchorPlacement, string> = {
        auto: "block-end center",
        top: "block-start center",
        bottom: "block-end center",
        left: "center inline-start",
        right: "center inline-end",
      };
      slip.style.setProperty("position-area", areas[placement]);
      if (CSS.supports("position-try-fallbacks", "flip-block, flip-inline")) {
        slip.style.setProperty("position-try-fallbacks", "flip-block, flip-inline");
      }
      slip.style.setProperty("margin", "8px");
    }

    let openedAsPopover = false;
    if (typeof slip.showPopover === "function") {
      try {
        slip.showPopover();
        openedAsPopover = true;
      } catch {
        slip.classList.add(":popover-open");
      }
    } else {
      slip.classList.add(":popover-open");
    }

    const updatePosition = () => {
      const currentAnchor = toAnchorRect(anchor, anchorRect);
      if (!currentAnchor || !slipRef.current) {
        setPosition(null);
        return;
      }

      const rect = slipRef.current.getBoundingClientRect();
      setPosition(
        calculateAnchorPosition(
          currentAnchor,
          {
            width: rect.width || slipRef.current.offsetWidth || 320,
            height: rect.height || slipRef.current.offsetHeight || 160,
          },
          { width: window.innerWidth, height: window.innerHeight },
          { placement }
        )
      );
    };

    updatePosition();
    const handleScroll = () => {
      if (dismissOnScroll) onOpenChange(false);
      else updatePosition();
    };

    window.addEventListener("resize", updatePosition, { passive: true });
    window.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    anchor?.ownerDocument.defaultView?.addEventListener("scroll", handleScroll, {
      capture: true,
      passive: true,
    });

    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updatePosition);
    if (resizeObserver) {
      resizeObserver.observe(slip);
      if (anchor) resizeObserver.observe(anchor);
    }

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", handleScroll, true);
      anchor?.ownerDocument.defaultView?.removeEventListener("scroll", handleScroll, true);
      resizeObserver?.disconnect();
      if (cssAnchorTarget && anchor instanceof HTMLElement) {
        if (previousAnchorName) anchor.style.setProperty("anchor-name", previousAnchorName);
        else anchor.style.removeProperty("anchor-name");
        slip.style.removeProperty("position-anchor");
        slip.style.removeProperty("position-area");
        slip.style.removeProperty("position-try-fallbacks");
        slip.style.removeProperty("margin");
      }
      if (openedAsPopover && slip.isConnected && typeof slip.hidePopover === "function") {
        try {
          slip.hidePopover();
        } catch {
          // Browsers without an active popover need no cleanup.
        }
      } else {
        slip.classList.remove(":popover-open");
      }
    };
  }, [open, anchor, anchorRect, placement, dismissOnScroll, onOpenChange, cssAnchorName, cssAnchorTarget]);

  useEffect(() => {
    if (!open) return;
    const slip = slipRef.current;

    const dismiss = (restoreFocus: boolean) => {
      if (restoreFocus && slip?.contains(document.activeElement)) {
        const target = returnFocusRef.current;
        window.requestAnimationFrame(() => {
          if (target?.isConnected) target.focus({ preventScroll: true });
        });
      }
      onOpenChange(false);
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (!dismissOnOutsideClick) return;
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (slip?.contains(target) || (anchor && anchor.contains(target))) return;
      dismiss(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      dismiss(true);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [open, anchor, dismissOnOutsideClick, onOpenChange]);

  if (!open) return null;

  const style: CSSProperties = {
    left: cssAnchorTarget ? undefined : position?.left ?? 12,
    top: cssAnchorTarget ? undefined : position?.top ?? 12,
    maxWidth: position?.maxWidth,
    maxHeight: position?.maxHeight,
  };

  return (
    <div
      ref={slipRef}
      {...({ popover: "manual" } as Record<string, string>)}
      role="dialog"
      aria-label={ariaLabel ?? (ariaLabelledBy ? undefined : "Details")}
      aria-labelledby={ariaLabelledBy}
      tabIndex={-1}
      style={style}
      className={cn(
        "fixed z-[70] m-0 w-[min(24rem,calc(100vw-1.5rem))] overflow-auto overscroll-contain",
        "rounded-[var(--r-2)] border border-[var(--hairline)] bg-[var(--surface)] p-4 text-[var(--ink-1)]",
        "shadow-[0_16px_36px_-22px_var(--shadow-color)] outline-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
        "forced-colors:border-[ButtonBorder] forced-colors:shadow-none",
        "motion-reduce:transition-none",
        className
      )}
    >
      {children}
    </div>
  );
}
