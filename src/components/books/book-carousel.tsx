"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  computeCopiesPerSide,
  computeNormalizationShift,
  findNearestCopyDomIndex,
  isInfiniteLoopActive,
  resolveCarouselStep,
  toCanonicalDomIndex,
  toLogicalIndex,
} from "@/lib/ui/carousel-loop";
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

  const isInfinite = isInfiniteLoopActive(loop, items.length);
  const itemsSignature = useMemo(() => items.map((item) => item.id).join("\0"), [items]);
  const layoutSignature = `${variant}:${align}:${items.length}:${isInfinite ? 1 : 0}`;
  const defaultCopies = isInfinite ? computeCopiesPerSide(items.length, 0, 0) : 0;

  const [copiesOverride, setCopiesOverride] = useState<{
    signature: string;
    count: number;
  } | null>(null);
  const copiesPerSide = isInfinite
    ? copiesOverride?.signature === layoutSignature
      ? copiesOverride.count
      : defaultCopies
    : 0;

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
  const suppressInitialSyncRef = useRef(true);
  const isCompensatingScrollRef = useRef(false);
  const lastControlledRef = useRef<number | undefined>(controlledIndex);
  const lastAnnouncedRef = useRef<number | null>(null);
  const alignedStateRef = useRef<{ signature: string; copies: number } | null>(null);
  const dragStateRef = useRef({ active: false, startX: 0, scrollLeft: 0, moved: false });
  const suppressNextClickRef = useRef(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  const renderedSlides = useMemo(() => {
    if (items.length === 0) return [];
    if (!isInfinite || copiesPerSide <= 0) {
      return items.map((item, idx) => ({
        key: item.id,
        item,
        logicalIndex: idx,
        copyIndex: 0,
        isCanonical: true,
      }));
    }

    const totalCopies = copiesPerSide * 2 + 1;
    const slides: Array<{
      key: string;
      item: CarouselSlideItem;
      logicalIndex: number;
      copyIndex: number;
      isCanonical: boolean;
    }> = [];

    for (let copyIndex = 0; copyIndex < totalCopies; copyIndex += 1) {
      const isCanonical = copyIndex === copiesPerSide;
      for (let idx = 0; idx < items.length; idx += 1) {
        const item = items[idx];
        slides.push({
          key: `${copyIndex}:${item.id}`,
          item,
          logicalIndex: idx,
          copyIndex,
          isCanonical,
        });
      }
    }

    return slides;
  }, [copiesPerSide, isInfinite, items]);

  const getSlides = useCallback((): HTMLElement[] => {
    const track = trackRef.current;
    if (!track) return [];
    return Array.from(track.children).filter(
      (node): node is HTMLElement => node instanceof HTMLElement
    );
  }, []);

  const getTrackPaddingLeft = useCallback((track: HTMLElement): number => {
    const parsed = Number.parseFloat(getComputedStyle(track).paddingLeft);
    return Number.isFinite(parsed) ? parsed : 6;
  }, []);

  const getTargetScrollLeft = useCallback(
    (targetDomIndex: number): number | null => {
      const track = trackRef.current;
      const slides = getSlides();
      const targetSlide = slides[targetDomIndex];
      if (!track || !targetSlide) return null;

      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const paddingLeft = getTrackPaddingLeft(track);
      const rawLeft =
        align === "center"
          ? targetSlide.offsetLeft + targetSlide.offsetWidth / 2 - track.clientWidth / 2
          : targetSlide.offsetLeft - paddingLeft;
      return Math.max(0, Math.min(maxScroll, rawLeft));
    },
    [align, getSlides, getTrackPaddingLeft]
  );

  const getCycleStride = useCallback((): number => {
    if (!isInfinite || items.length === 0) return 0;
    const slides = getSlides();
    const canonicalFirst = slides[copiesPerSide * items.length];
    const suffixFirst = slides[(copiesPerSide + 1) * items.length];
    if (!canonicalFirst || !suffixFirst) return 0;
    return Math.max(0, suffixFirst.offsetLeft - canonicalFirst.offsetLeft);
  }, [copiesPerSide, getSlides, isInfinite, items.length]);

  const getNearestDomIndex = useCallback((): number => {
    const track = trackRef.current;
    const slides = getSlides();
    if (!track || slides.length === 0) return 0;

    const paddingLeft = getTrackPaddingLeft(track);
    const targetAnchor =
      align === "center"
        ? track.scrollLeft + track.clientWidth / 2
        : track.scrollLeft + paddingLeft;

    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let idx = 0; idx < slides.length; idx += 1) {
      const slide = slides[idx];
      const slideAnchor =
        align === "center" ? slide.offsetLeft + slide.offsetWidth / 2 : slide.offsetLeft;
      const dist = Math.abs(slideAnchor - targetAnchor);
      if (dist < bestDistance) {
        bestDistance = dist;
        bestIndex = idx;
      }
    }
    return bestIndex;
  }, [align, getSlides, getTrackPaddingLeft]);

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

  const syncResponsiveCopies = useCallback(() => {
    const track = trackRef.current;
    if (!track || !isInfinite || items.length < 3 || track.clientWidth <= 0) return;
    const slides = getSlides();
    const canonicalStart = copiesPerSide * items.length;
    const canonicalFirst = slides[canonicalStart];
    const nextCycleFirst = slides[canonicalStart + items.length];
    const measuredCycle =
      canonicalFirst && nextCycleFirst
        ? nextCycleFirst.offsetLeft - canonicalFirst.offsetLeft
        : 0;
    if (measuredCycle <= 0) return;

    const needed = computeCopiesPerSide(items.length, measuredCycle, track.clientWidth);
    if (needed !== copiesPerSide) {
      setCopiesOverride({ signature: layoutSignature, count: needed });
    }
  }, [copiesPerSide, getSlides, isInfinite, items.length, layoutSignature]);

  const instantShiftBy = useCallback((delta: number) => {
    const track = trackRef.current;
    if (!track || Math.abs(delta) < 0.5) return;
    const prevBehavior = track.style.scrollBehavior;
    const prevSnap = track.style.scrollSnapType;
    isCompensatingScrollRef.current = true;
    track.style.scrollBehavior = "auto";
    track.style.scrollSnapType = "none";
    track.scrollLeft = track.scrollLeft + delta;
    requestAnimationFrame(() => {
      isCompensatingScrollRef.current = false;
      requestAnimationFrame(() => {
        if (trackRef.current) {
          trackRef.current.style.scrollSnapType = prevSnap;
          trackRef.current.style.scrollBehavior = prevBehavior;
        }
      });
    });
  }, []);

  const commitActiveIndex = useCallback(
    (nextLogicalIndex: number) => {
      const normalized = toLogicalIndex(nextLogicalIndex, items.length);
      setUncontrolledSlide(normalized);
      lastControlledRef.current = normalized;
      onActiveIndexChange?.(normalized);
      if (hasUserInteractedRef.current && lastAnnouncedRef.current !== normalized) {
        lastAnnouncedRef.current = normalized;
        setStatusMessage(
          `Slide ${normalized + 1} of ${items.length}: ${items[normalized]?.label || ""}`
        );
      }
    },
    [items, onActiveIndexChange]
  );

  const scrollToDomIndex = useCallback(
    (targetDomIndex: number, instant = false) => {
      const track = trackRef.current;
      if (!track || items.length === 0) return;

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const shouldInstant = instant || reduced;
      const effectiveDomIndex =
        shouldInstant && isInfinite
          ? toCanonicalDomIndex(
              toLogicalIndex(targetDomIndex, items.length),
              items.length,
              copiesPerSide
            )
          : targetDomIndex;

      const targetLeft = getTargetScrollLeft(effectiveDomIndex);
      if (targetLeft === null) return;

      if (pendingClearTimerRef.current) {
        clearTimeout(pendingClearTimerRef.current);
        pendingClearTimerRef.current = null;
      }

      if (shouldInstant) {
        pendingTargetRef.current = null;
        requestedScrollLeftRef.current = null;
        const prevBehavior = track.style.scrollBehavior;
        const prevSnap = track.style.scrollSnapType;
        isCompensatingScrollRef.current = true;
        track.style.scrollBehavior = "auto";
        track.style.scrollSnapType = "none";
        track.scrollTo({ left: targetLeft, behavior: "instant" });
        requestAnimationFrame(() => {
          isCompensatingScrollRef.current = false;
          requestAnimationFrame(() => {
            if (trackRef.current) {
              trackRef.current.style.scrollSnapType = prevSnap;
              trackRef.current.style.scrollBehavior = prevBehavior;
            }
          });
        });
        return;
      }

      if (Math.abs(track.scrollLeft - targetLeft) <= 2) {
        pendingTargetRef.current = null;
        requestedScrollLeftRef.current = null;
        if (isInfinite) {
          const shift = computeNormalizationShift(
            effectiveDomIndex,
            items.length,
            copiesPerSide,
            getCycleStride()
          );
          if (shift !== 0) instantShiftBy(shift);
        }
        return;
      }

      requestedScrollLeftRef.current = targetLeft;
      pendingTargetRef.current = effectiveDomIndex;
      track.scrollTo({ left: targetLeft, behavior: "smooth" });

      pendingClearTimerRef.current = setTimeout(() => {
        if (pendingTargetRef.current === null) return;
        const settledDom = pendingTargetRef.current;
        requestedScrollLeftRef.current = null;
        pendingTargetRef.current = null;
        if (isInfinite) {
          const shift = computeNormalizationShift(
            settledDom,
            items.length,
            copiesPerSide,
            getCycleStride()
          );
          if (shift !== 0) instantShiftBy(shift);
        }
        syncBoundaryButtons();
      }, 750);
    },
    [
      copiesPerSide,
      getCycleStride,
      getTargetScrollLeft,
      instantShiftBy,
      isInfinite,
      items.length,
      syncBoundaryButtons,
    ]
  );

  // Align initial active slide (or re-align when slide IDs or buffer copy count change)
  useEffect(() => {
    const track = trackRef.current;
    if (!track || items.length === 0) return;

    const prev = alignedStateRef.current;
    const signatureChanged = !prev || prev.signature !== itemsSignature;
    const copiesChanged = !prev || prev.copies !== copiesPerSide;
    if (!signatureChanged && !copiesChanged) return;

    suppressInitialSyncRef.current = true;
    const targetLogical =
      controlledIndex !== undefined &&
      controlledIndex >= 0 &&
      controlledIndex < items.length
        ? controlledIndex
        : Math.min(activeSlide, items.length - 1);

    const targetDomIndex = isInfinite
      ? toCanonicalDomIndex(targetLogical, items.length, copiesPerSide)
      : targetLogical;

    alignedStateRef.current = {
      signature: itemsSignature,
      copies: copiesPerSide,
    };

    if (isInfinite || targetDomIndex > 0 || align === "center") {
      scrollToDomIndex(targetDomIndex, true);
    }
    syncBoundaryButtons();

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        suppressInitialSyncRef.current = false;
        syncBoundaryButtons();
        syncResponsiveCopies();
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [
    activeSlide,
    align,
    controlledIndex,
    copiesPerSide,
    isInfinite,
    items.length,
    itemsSignature,
    scrollToDomIndex,
    syncBoundaryButtons,
    syncResponsiveCopies,
  ]);

  // Keep clone slide links/buttons out of Tab order and accessibility tree while preserving clicks
  useEffect(() => {
    const track = trackRef.current;
    if (!track || !isInfinite) return;

    const cloneFocusables = track.querySelectorAll<HTMLElement>(
      '[data-carousel-clone="true"] a, [data-carousel-clone="true"] button, [data-carousel-clone="true"] input, [data-carousel-clone="true"] select, [data-carousel-clone="true"] textarea, [data-carousel-clone="true"] [tabindex]'
    );
    cloneFocusables.forEach((el) => {
      if (el.getAttribute("tabindex") !== "-1") {
        el.setAttribute("tabindex", "-1");
      }
    });
  }, [renderedSlides, isInfinite]);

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
  }, [align, renderedSlides.length, variant]);

  const stepDirection = useCallback(
    (dir: -1 | 1) => {
      if (items.length === 0) return;
      hasUserInteractedRef.current = true;
      isCompensatingScrollRef.current = false;

      const baseDomIndex =
        pendingTargetRef.current !== null ? pendingTargetRef.current : getNearestDomIndex();

      const step = resolveCarouselStep({
        baseDomIndex,
        direction: dir,
        itemCount: items.length,
        copiesPerSide,
        isInfinite,
        loop,
      });

      commitActiveIndex(step.logicalIndex);

      if (step.requiresCanonicalReset) {
        const shift = computeNormalizationShift(
          step.resetFromDomIndex,
          items.length,
          copiesPerSide,
          getCycleStride()
        );
        if (shift !== 0) {
          instantShiftBy(shift);
          requestAnimationFrame(() => {
            scrollToDomIndex(step.targetDomIndex, false);
          });
          return;
        }
      }

      scrollToDomIndex(step.targetDomIndex, false);
    },
    [
      commitActiveIndex,
      copiesPerSide,
      getCycleStride,
      getNearestDomIndex,
      instantShiftBy,
      isInfinite,
      items.length,
      loop,
      scrollToDomIndex,
    ]
  );

  const goToLogicalIndex = useCallback(
    (targetLogicalIndex: number) => {
      if (targetLogicalIndex < 0 || targetLogicalIndex >= items.length) return;
      hasUserInteractedRef.current = true;
      isCompensatingScrollRef.current = false;

      commitActiveIndex(targetLogicalIndex);

      if (isInfinite) {
        const currentDom =
          pendingTargetRef.current !== null ? pendingTargetRef.current : getNearestDomIndex();
        const shift = computeNormalizationShift(
          currentDom,
          items.length,
          copiesPerSide,
          getCycleStride()
        );
        const canonicalTarget = toCanonicalDomIndex(
          targetLogicalIndex,
          items.length,
          copiesPerSide
        );
        if (shift !== 0) {
          instantShiftBy(shift);
          requestAnimationFrame(() => {
            scrollToDomIndex(canonicalTarget, false);
          });
          return;
        }
        scrollToDomIndex(canonicalTarget, false);
        return;
      }

      scrollToDomIndex(targetLogicalIndex, false);
    },
    [
      commitActiveIndex,
      copiesPerSide,
      getCycleStride,
      getNearestDomIndex,
      instantShiftBy,
      isInfinite,
      items.length,
      scrollToDomIndex,
    ]
  );

  // Sync external controlledIndex updates (e.g., Specimen buttons or visible card click)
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
    isCompensatingScrollRef.current = false;

    const currentDom =
      pendingTargetRef.current !== null ? pendingTargetRef.current : getNearestDomIndex();
    const targetDomIndex = isInfinite
      ? findNearestCopyDomIndex(currentDom, controlledIndex, items.length, copiesPerSide)
      : controlledIndex;

    scrollToDomIndex(targetDomIndex, false);
  }, [controlledIndex, copiesPerSide, getNearestDomIndex, isInfinite, items.length, scrollToDomIndex]);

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

    const nearestDom = expectedTarget !== null ? expectedTarget : getNearestDomIndex();
    const nearestLogical = toLogicalIndex(nearestDom, items.length);

    if (isInfinite && !dragStateRef.current.active) {
      const shift = computeNormalizationShift(
        nearestDom,
        items.length,
        copiesPerSide,
        getCycleStride()
      );
      if (shift !== 0) {
        instantShiftBy(shift);
      }
    }

    syncBoundaryButtons();
    if (nearestLogical !== activeSlide) {
      commitActiveIndex(nearestLogical);
    } else if (hasUserInteractedRef.current && lastAnnouncedRef.current !== nearestLogical) {
      lastAnnouncedRef.current = nearestLogical;
      setStatusMessage(
        `Slide ${nearestLogical + 1} of ${items.length}: ${items[nearestLogical]?.label || ""}`
      );
    }
  }, [
    activeSlide,
    commitActiveIndex,
    copiesPerSide,
    getCycleStride,
    getNearestDomIndex,
    instantShiftBy,
    isInfinite,
    items,
    syncBoundaryButtons,
  ]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const onScroll = () => {
      if (suppressInitialSyncRef.current || isCompensatingScrollRef.current) return;
      syncBoundaryButtons();

      if (
        isInfinite &&
        pendingTargetRef.current === null &&
        !dragStateRef.current.active
      ) {
        const stride = getCycleStride();
        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        const safetyEdge = Math.min(stride * 0.45, track.clientWidth * 0.35);
        if (
          stride > 0 &&
          safetyEdge > 0 &&
          (track.scrollLeft < safetyEdge || track.scrollLeft > maxScroll - safetyEdge)
        ) {
          const nearestDom = getNearestDomIndex();
          const shift = computeNormalizationShift(
            nearestDom,
            items.length,
            copiesPerSide,
            stride
          );
          if (shift !== 0) {
            instantShiftBy(shift);
          }
        }
      }

      if (pendingTargetRef.current === null && rafRef.current === null) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          if (pendingTargetRef.current !== null || suppressInitialSyncRef.current) return;
          const nearestLogical = toLogicalIndex(getNearestDomIndex(), items.length);
          setUncontrolledSlide(nearestLogical);
          if (controlledIndex !== undefined && nearestLogical !== lastControlledRef.current) {
            lastControlledRef.current = nearestLogical;
            onActiveIndexChange?.(nearestLogical);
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
      syncResponsiveCopies();
    });
    resizeObserver.observe(track);

    return () => {
      track.removeEventListener("scroll", onScroll);
      if ("onscrollend" in window) {
        track.removeEventListener("scrollend", onScrollEnd);
      }
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      if (dragSettleTimerRef.current) clearTimeout(dragSettleTimerRef.current);
      if (pendingClearTimerRef.current) clearTimeout(pendingClearTimerRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      resizeObserver.disconnect();
    };
  }, [
    controlledIndex,
    copiesPerSide,
    getCycleStride,
    getNearestDomIndex,
    handleSettled,
    instantShiftBy,
    isInfinite,
    items.length,
    onActiveIndexChange,
    syncBoundaryButtons,
    syncResponsiveCopies,
  ]);

  // Desktop mouse drag-to-scroll with seamless infinite wrap-around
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
    if (dragSettleTimerRef.current) {
      clearTimeout(dragSettleTimerRef.current);
      dragSettleTimerRef.current = null;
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
      isCompensatingScrollRef.current = false;
      setIsDragging(true);
    }
    if (!dragStateRef.current.moved) return;

    let nextLeft = dragStateRef.current.scrollLeft - dx;
    if (isInfinite) {
      const stride = getCycleStride();
      const canonicalBandStart = getTargetScrollLeft(copiesPerSide * items.length);
      if (stride > 0 && canonicalBandStart !== null) {
        const minSafe = canonicalBandStart - stride * 0.5;
        const maxSafe = canonicalBandStart + stride * 1.5;
        while (nextLeft < minSafe) {
          nextLeft += stride;
          dragStateRef.current.scrollLeft += stride;
        }
        while (nextLeft >= maxSafe) {
          nextLeft -= stride;
          dragStateRef.current.scrollLeft -= stride;
        }
      }
    }
    track.scrollLeft = nextLeft;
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
      if (dragSettleTimerRef.current) {
        clearTimeout(dragSettleTimerRef.current);
      }
      dragSettleTimerRef.current = setTimeout(() => {
        dragSettleTimerRef.current = null;
        if (!dragStateRef.current.active && pendingTargetRef.current === null) {
          handleSettled();
        }
      }, 150);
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
        data-infinite={isInfinite ? "true" : "false"}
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
        {renderedSlides.map((slide) => (
          <div
            key={slide.key}
            role={slide.isCanonical ? "group" : undefined}
            aria-roledescription={slide.isCanonical ? "slide" : undefined}
            aria-label={
              slide.isCanonical
                ? `${slide.logicalIndex + 1} of ${items.length}: ${slide.item.label}`
                : undefined
            }
            aria-hidden={slide.isCanonical ? undefined : true}
            data-carousel-copy={slide.copyIndex}
            data-carousel-clone={slide.isCanonical ? undefined : "true"}
            className={cn(
              "pt-carousel-slide shrink-0",
              slideClassName ||
                (variant === "spotlight"
                  ? "w-[76%] sm:w-[240px] md:w-[250px]"
                  : "w-[68%] sm:w-[205px] md:w-[220px]")
            )}
          >
            <div className="pt-carousel-slide-depth">{slide.item.content}</div>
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
                onClick={() => goToLogicalIndex(marker.index)}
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
