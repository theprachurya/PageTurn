"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CarouselSlideItem {
  id: string;
  label: string;
  content: React.ReactNode;
}

interface BookCarouselProps {
  ariaLabel: string;
  items: CarouselSlideItem[];
  variant?: "shelf" | "spotlight";
  loop?: boolean;
  align?: "start" | "center";
  slideClassName?: string;
  activeIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  className?: string;
  headerRight?: React.ReactNode;
  title?: string;
  subtitle?: string;
}

export function BookCarousel({
  ariaLabel,
  items,
  variant = "shelf",
  loop = false,
  align = "start",
  slideClassName,
  activeIndex: controlledIndex,
  onActiveIndexChange,
  className,
  headerRight,
  title,
  subtitle,
}: BookCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const prevBtnRef = useRef<HTMLButtonElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);

  const [uncontrolledSlide, setUncontrolledSlide] = useState(0);
  const activeSlide =
    controlledIndex !== undefined &&
    controlledIndex >= 0 &&
    controlledIndex < items.length
      ? controlledIndex
      : Math.min(uncontrolledSlide, Math.max(0, items.length - 1));

  const [statusMessage, setStatusMessage] = useState("");
  const [atStart, setAtStart] = useState(!loop);
  const [atEnd, setAtEnd] = useState(!loop && items.length <= 1);
  const [isDragging, setIsDragging] = useState(false);

  const pendingTargetRef = useRef<number | null>(null);
  const requestedScrollLeftRef = useRef<number | null>(null);
  const hasUserInteractedRef = useRef(false);
  const hasMountedRef = useRef(false);
  const suppressInitialSyncRef = useRef(true);
  const lastControlledRef = useRef<number | undefined>(controlledIndex);
  const dragStateRef = useRef({ active: false, startX: 0, scrollLeft: 0, moved: false });
  const suppressNextClickRef = useRef(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  const getSlides = useCallback((): HTMLElement[] => {
    const track = trackRef.current;
    if (!track) return [];
    return Array.from(track.children).filter(
      (node): node is HTMLElement => node instanceof HTMLElement
    );
  }, []);

  const getNearestDomIndex = useCallback((): number => {
    const track = trackRef.current;
    const slides = getSlides();
    if (!track || slides.length === 0) return 0;

    const trackRect = track.getBoundingClientRect();
    const targetAnchor =
      align === "center" ? trackRect.left + trackRect.width / 2 : trackRect.left + 24;

    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    slides.forEach((slide, idx) => {
      const rect = slide.getBoundingClientRect();
      const slideAnchor = align === "center" ? rect.left + rect.width / 2 : rect.left;
      const dist = Math.abs(slideAnchor - targetAnchor);
      if (dist < bestDistance) {
        bestDistance = dist;
        bestIndex = idx;
      }
    });
    return bestIndex;
  }, [align, getSlides]);

  const syncBoundaryButtons = useCallback(() => {
    const track = trackRef.current;
    if (!track || (loop && items.length > 1)) {
      setAtStart(false);
      setAtEnd(false);
      return;
    }

    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const nextAtStart = track.scrollLeft <= 6;
    const nextAtEnd = track.scrollLeft >= maxScroll - 6 || maxScroll <= 4;

    if (nextAtStart && document.activeElement === prevBtnRef.current) {
      nextBtnRef.current?.focus();
    } else if (nextAtEnd && document.activeElement === nextBtnRef.current) {
      prevBtnRef.current?.focus();
    }
    setAtStart(nextAtStart);
    setAtEnd(nextAtEnd);
  }, [items.length, loop]);

  const scrollToDomIndex = useCallback(
    (targetDomIndex: number, instant = false) => {
      const track = trackRef.current;
      const slides = getSlides();
      const targetSlide = slides[targetDomIndex];
      if (!track || !targetSlide) return;

      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const rawLeft =
        align === "center"
          ? targetSlide.offsetLeft + targetSlide.offsetWidth / 2 - track.clientWidth / 2
          : targetSlide.offsetLeft - 6;
      const targetLeft = Math.max(0, Math.min(maxScroll, rawLeft));

      requestedScrollLeftRef.current = targetLeft;
      pendingTargetRef.current = targetDomIndex;

      if (pendingClearTimerRef.current) {
        clearTimeout(pendingClearTimerRef.current);
      }

      if (instant) {
        const prevBehavior = track.style.scrollBehavior;
        track.style.scrollBehavior = "auto";
        track.style.scrollSnapType = "none";
        track.scrollTo({ left: targetLeft, behavior: "instant" });
        pendingTargetRef.current = null;
        requestedScrollLeftRef.current = null;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (trackRef.current) {
              trackRef.current.style.scrollSnapType = "";
              trackRef.current.style.scrollBehavior = prevBehavior;
            }
          });
        });
        return;
      }

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({ left: targetLeft, behavior: reduced ? "instant" : "smooth" });
      pendingClearTimerRef.current = setTimeout(() => {
        pendingTargetRef.current = null;
        requestedScrollLeftRef.current = null;
      }, 650);
    },
    [align, getSlides]
  );

  // Align initial active slide cleanly on mount without triggering selection drift
  useEffect(() => {
    if (!trackRef.current || hasMountedRef.current) return;
    hasMountedRef.current = true;
    suppressInitialSyncRef.current = true;

    const initialIdx =
      controlledIndex !== undefined &&
      controlledIndex >= 0 &&
      controlledIndex < items.length
        ? controlledIndex
        : 0;

    if (initialIdx > 0 || align === "center") {
      scrollToDomIndex(initialIdx, true);
    }
    syncBoundaryButtons();

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        suppressInitialSyncRef.current = false;
        syncBoundaryButtons();
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [align, controlledIndex, items.length, scrollToDomIndex, syncBoundaryButtons]);

  // WAAPI fallback for scroll-driven spotlight scale when view-timeline isn't supported
  useEffect(() => {
    const track = trackRef.current;
    if (!track || variant !== "spotlight" || align !== "center") return;
    const supportsViewTimeline = CSS.supports(
      "(animation-timeline: view()) and (animation-range: entry)"
    );
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (supportsViewTimeline || reducedMotion) return;

    const targets = Array.from(
      track.querySelectorAll<HTMLElement>(".pt-carousel-slide-depth")
    );
    if (targets.length === 0) return;

    const animations = new Map<HTMLElement, Animation>();
    targets.forEach((el) => {
      const anim = el.animate(
        [
          { transform: "scale(0.95) translateY(5px)", opacity: 0.96 },
          { transform: "scale(1) translateY(0px)", opacity: 1 },
          { transform: "scale(0.95) translateY(5px)", opacity: 0.96 },
        ],
        { duration: 1, fill: "both" }
      );
      anim.pause();
      animations.set(el, anim);
    });

    const tick = () => {
      const trackRect = track.getBoundingClientRect();
      if (trackRect.width <= 0) return;
      targets.forEach((el) => {
        const anim = animations.get(el);
        if (!anim) return;
        const rect = el.getBoundingClientRect();
        const centerProgress =
          (rect.left + rect.width / 2 - trackRect.left) / trackRect.width;
        anim.currentTime = Math.max(0, Math.min(1, centerProgress));
      });
    };

    tick();
    track.addEventListener("scroll", tick, { passive: true });
    return () => {
      track.removeEventListener("scroll", tick);
      animations.forEach((anim) => anim.cancel());
    };
  }, [align, items.length, variant]);

  const commitActiveIndex = useCallback(
    (nextIndex: number) => {
      setUncontrolledSlide(nextIndex);
      lastControlledRef.current = nextIndex;
      onActiveIndexChange?.(nextIndex);
      if (hasUserInteractedRef.current) {
        setStatusMessage(
          `Slide ${nextIndex + 1} of ${items.length}: ${items[nextIndex]?.label || ""}`
        );
      }
    },
    [items, onActiveIndexChange]
  );

  const stepDirection = useCallback(
    (dir: -1 | 1) => {
      if (items.length === 0) return;
      hasUserInteractedRef.current = true;

      const baseIndex =
        pendingTargetRef.current !== null ? pendingTargetRef.current : getNearestDomIndex();
      const nextIndex = loop
        ? (baseIndex + dir + items.length) % items.length
        : Math.max(0, Math.min(items.length - 1, baseIndex + dir));

      commitActiveIndex(nextIndex);
      scrollToDomIndex(nextIndex, false);
    },
    [commitActiveIndex, getNearestDomIndex, items.length, loop, scrollToDomIndex]
  );

  const goToDomIndex = useCallback(
    (targetDomIndex: number) => {
      if (targetDomIndex < 0 || targetDomIndex >= items.length) return;
      hasUserInteractedRef.current = true;
      commitActiveIndex(targetDomIndex);
      scrollToDomIndex(targetDomIndex, false);
    },
    [commitActiveIndex, items.length, scrollToDomIndex]
  );

  // Sync external controlledIndex updates (e.g., Specimen buttons or card click) to scroll position
  useEffect(() => {
    if (
      controlledIndex === undefined ||
      controlledIndex < 0 ||
      controlledIndex >= items.length ||
      controlledIndex === lastControlledRef.current
    ) {
      return;
    }
    lastControlledRef.current = controlledIndex;
    hasUserInteractedRef.current = true;
    scrollToDomIndex(controlledIndex, false);
  }, [controlledIndex, items.length, scrollToDomIndex]);

  const handleSettled = useCallback(() => {
    const track = trackRef.current;
    if (!track || suppressInitialSyncRef.current) return;

    if (
      requestedScrollLeftRef.current !== null &&
      Math.abs(track.scrollLeft - requestedScrollLeftRef.current) > 8
    ) {
      return;
    }

    const expectedTarget = pendingTargetRef.current;
    requestedScrollLeftRef.current = null;
    pendingTargetRef.current = null;
    if (pendingClearTimerRef.current) {
      clearTimeout(pendingClearTimerRef.current);
      pendingClearTimerRef.current = null;
    }

    const nearest = expectedTarget !== null ? expectedTarget : getNearestDomIndex();
    syncBoundaryButtons();
    if (nearest !== activeSlide) {
      commitActiveIndex(nearest);
    } else if (hasUserInteractedRef.current) {
      setStatusMessage(
        `Slide ${nearest + 1} of ${items.length}: ${items[nearest]?.label || ""}`
      );
    }
  }, [activeSlide, commitActiveIndex, getNearestDomIndex, items, syncBoundaryButtons]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const onScroll = () => {
      if (suppressInitialSyncRef.current) return;
      syncBoundaryButtons();
      if (pendingTargetRef.current === null && rafRef.current === null) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          if (pendingTargetRef.current !== null || suppressInitialSyncRef.current) return;
          const nearest = getNearestDomIndex();
          setUncontrolledSlide(nearest);
          if (controlledIndex !== undefined && nearest !== lastControlledRef.current) {
            lastControlledRef.current = nearest;
            onActiveIndexChange?.(nearest);
          }
        });
      }
      if (!("onscrollend" in window)) {
        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
        settleTimerRef.current = setTimeout(() => {
          handleSettled();
        }, 120);
      }
    };

    const onScrollEnd = () => {
      handleSettled();
    };

    track.addEventListener("scroll", onScroll, { passive: true });
    if ("onscrollend" in window) {
      track.addEventListener("scrollend", onScrollEnd);
    }

    const resizeObserver = new ResizeObserver(() => {
      syncBoundaryButtons();
    });
    resizeObserver.observe(track);

    return () => {
      track.removeEventListener("scroll", onScroll);
      if ("onscrollend" in window) {
        track.removeEventListener("scrollend", onScrollEnd);
      }
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      if (pendingClearTimerRef.current) clearTimeout(pendingClearTimerRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      resizeObserver.disconnect();
    };
  }, [controlledIndex, getNearestDomIndex, handleSettled, onActiveIndexChange, syncBoundaryButtons]);

  // Desktop mouse drag-to-scroll without blocking card navigation or button clicks
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track || e.button !== 0) return;
    if (
      (e.target as HTMLElement)?.closest(
        'input, textarea, select, [role="menu"], [role="menuitem"], .book-card-options'
      )
    ) {
      return;
    }
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      scrollLeft: track.scrollLeft,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track || !dragStateRef.current.active) return;
    const dx = e.clientX - dragStateRef.current.startX;
    if (!dragStateRef.current.moved && Math.abs(dx) > 6) {
      dragStateRef.current.moved = true;
      hasUserInteractedRef.current = true;
      pendingTargetRef.current = null;
      requestedScrollLeftRef.current = null;
      setIsDragging(true);
    }
    if (dragStateRef.current.moved) {
      track.scrollLeft = dragStateRef.current.scrollLeft - dx;
    }
  };

  const handleMouseUpOrLeave = () => {
    if (!dragStateRef.current.active) return;
    const didMove = dragStateRef.current.moved;
    dragStateRef.current.active = false;
    dragStateRef.current.moved = false;
    setIsDragging(false);
    if (didMove) {
      suppressNextClickRef.current = true;
      requestAnimationFrame(() => {
        suppressNextClickRef.current = false;
      });
    }
  };

  const markerItems = useMemo(
    () => items.map((item, index) => ({ id: item.id, label: item.label, index })),
    [items]
  );

  if (items.length === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      className={cn("relative", className)}
    >
      {(title || subtitle || headerRight || items.length > 1) && (
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            {title && (
              <h2 className="font-editorial text-2xl sm:text-[1.7rem] font-medium tracking-tight text-[var(--pt-ink)]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs sm:text-sm text-[var(--pt-ink-muted)] mt-0.5">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {headerRight}
            {items.length > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  ref={prevBtnRef}
                  type="button"
                  disabled={!loop && atStart}
                  onClick={() => stepDirection(-1)}
                  aria-label="Previous slide"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  ref={nextBtnRef}
                  type="button"
                  disabled={!loop && atEnd}
                  onClick={() => stepDirection(1)}
                  aria-label="Next slide"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div
        ref={trackRef}
        tabIndex={0}
        role="group"
        aria-label={`${ariaLabel} slides`}
        data-variant={variant}
        data-align={align}
        data-loop={loop ? "true" : "false"}
        data-dragging={isDragging ? "true" : "false"}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          if (suppressNextClickRef.current) {
            e.preventDefault();
            e.stopPropagation();
            suppressNextClickRef.current = false;
          }
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "ArrowRight") {
            e.preventDefault();
            stepDirection(1);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            stepDirection(-1);
          }
        }}
        className="pt-carousel-track cursor-grab focus-visible:outline-2 focus-visible:outline-[var(--pt-accent)] rounded-2xl"
      >
        {items.map((item, idx) => (
          <div
            key={item.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${idx + 1} of ${items.length}: ${item.label}`}
            className={cn(
              "pt-carousel-slide shrink-0",
              slideClassName ||
                (variant === "spotlight"
                  ? "w-[76%] sm:w-[240px] md:w-[250px]"
                  : "w-[68%] sm:w-[205px] md:w-[220px]")
            )}
          >
            <div className="pt-carousel-slide-depth">{item.content}</div>
          </div>
        ))}
      </div>

      <p className="pt-visually-hidden" role="status" aria-live="polite">
        {statusMessage}
      </p>

      {items.length > 1 && (
        <nav
          aria-label={`Choose slide in ${ariaLabel}`}
          className="mt-1 flex flex-wrap items-center justify-center gap-1"
        >
          {markerItems.map((marker) => {
            const isActive = activeSlide === marker.index;
            return (
              <button
                key={marker.id}
                type="button"
                aria-label={`Go to ${marker.label}`}
                aria-current={isActive ? "true" : undefined}
                onClick={() => goToDomIndex(marker.index)}
                className="group inline-flex h-7 min-w-7 items-center justify-center px-1 cursor-pointer"
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-all duration-300",
                    isActive
                      ? "w-6 bg-[var(--pt-accent)] ring-1 ring-[var(--pt-accent)]"
                      : "w-1.5 bg-[var(--pt-border-strong)] group-hover:bg-[var(--pt-ink-muted)]"
                  )}
                />
              </button>
            );
          })}
        </nav>
      )}
    </section>
  );
}
