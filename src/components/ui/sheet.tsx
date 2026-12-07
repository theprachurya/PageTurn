"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export type SheetVariant = "responsive" | "bottom" | "side";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  variant?: SheetVariant;
  snapPoints?: readonly [number, number];
  initialSnapPoint?: number;
  preventClose?: boolean;
  className?: string;
  children: ReactNode;
}

const DEFAULT_SNAP_POINTS = [0.4, 0.9] as const;

function normalizeSnapPoints(points: readonly [number, number]): [number, number] {
  const first = Math.min(0.88, Math.max(0.3, points[0]));
  const second = Math.min(0.92, Math.max(first, points[1]));
  return [first, second];
}

function findSnapIndex(points: readonly number[], value: number): number {
  return points.reduce(
    (bestIndex, point, index) =>
      Math.abs(point - value) < Math.abs(points[bestIndex] - value) ? index : bestIndex,
    0
  );
}

export function Sheet({
  open,
  onClose,
  title,
  description,
  ariaLabel,
  ariaLabelledBy,
  variant = "responsive",
  snapPoints = DEFAULT_SNAP_POINTS,
  initialSnapPoint,
  preventClose = false,
  className,
  children,
}: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const closedByPropRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const ignoreClickRef = useRef(false);
  const generatedTitleId = useId();
  const resolvedLabelledBy = ariaLabelledBy ?? (title ? generatedTitleId : undefined);
  const points = useMemo(() => normalizeSnapPoints(snapPoints), [snapPoints]);
  const startingIndex = findSnapIndex(points, initialSnapPoint ?? points[0]);
  const [snapIndex, setSnapIndex] = useState(() => startingIndex);
  const [height, setHeight] = useState(() => points[startingIndex]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      closedByPropRef.current = true;
      dialog.close();
    }
  }, [open]);

  const selectSnap = (index: number) => {
    const next = Math.min(points.length - 1, Math.max(0, index));
    setSnapIndex(next);
    setHeight(points[next]);
  };

  const isSidePanel = () =>
    variant === "side" ||
    (variant === "responsive" &&
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 768px), (max-height: 500px)").matches);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start) return;

    const sidePanel = isSidePanel();
    const distance = sidePanel ? event.clientX - start.x : event.clientY - start.y;
    if (Math.abs(distance) < 8) return;

    ignoreClickRef.current = true;
    window.requestAnimationFrame(() => {
      ignoreClickRef.current = false;
    });

    if (distance > 120 && (sidePanel || snapIndex === 0)) {
      if (!preventClose) onClose();
      return;
    }

    if (!sidePanel && distance > 50) {
      selectSnap(Math.max(0, snapIndex - 1));
    } else if (!sidePanel && distance < -50) {
      selectSnap(Math.min(points.length - 1, snapIndex + 1));
    }
  };

  const style = {
    "--sheet-height": `${height * 100}dvh`,
  } as CSSProperties;

  const sideClasses =
    variant === "side"
      ? "!bottom-0 !left-auto !right-0 !top-0 !h-dvh !max-h-dvh !w-[min(28rem,100vw)] !rounded-none"
      : variant === "responsive"
        ? cn(
            "md:!bottom-0 md:!left-auto md:!right-0 md:!top-0 md:!h-dvh md:!max-h-dvh",
            "md:!w-[min(28rem,100vw)] md:!rounded-none md:!border-y-0 md:!border-l",
            "[@media(max-height:500px)]:!bottom-0 [@media(max-height:500px)]:!left-auto",
            "[@media(max-height:500px)]:!right-0 [@media(max-height:500px)]:!top-0",
            "[@media(max-height:500px)]:!h-dvh [@media(max-height:500px)]:!max-h-dvh",
            "[@media(max-height:500px)]:!w-[min(28rem,100vw)] [@media(max-height:500px)]:!rounded-none"
          )
        : "";

  return (
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel ?? (resolvedLabelledBy ? undefined : "Panel")}
      aria-labelledby={resolvedLabelledBy}
      tabIndex={-1}
      data-variant={variant}
      onCancel={(event) => {
        event.preventDefault();
        if (!preventClose) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !preventClose) onClose();
      }}
      onClose={() => {
        if (closedByPropRef.current) {
          closedByPropRef.current = false;
          return;
        }
        if (open && !preventClose) onClose();
      }}
      className={cn(
        "pt-dialog fixed !m-0 !w-screen !max-w-none !overflow-hidden overscroll-contain !p-0",
        "!bottom-0 !left-0 !right-0 !top-auto !h-[var(--sheet-height)] !max-h-[90dvh]",
        "!rounded-t-[var(--r-3)] border border-[var(--border-subtle,var(--hairline))] bg-[var(--bg-surface,var(--surface))] text-[var(--text-primary,var(--ink-1))]",
        "flex flex-col shadow-[0_-18px_48px_-30px_var(--shadow-color)]",
        "transition-[height,border-radius,opacity,transform] duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
        "focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--accent-primary,var(--accent))]",
        "forced-colors:border-[ButtonBorder] forced-colors:shadow-none",
        sideClasses,
        className
      )}
      style={style}
    >
      <div className="relative flex min-h-12 shrink-0 items-center justify-center px-14 pt-1">
        <div
          ref={handleRef}
          role="slider"
          aria-label="Resize panel"
          aria-valuemin={Math.round(points[0] * 100)}
          aria-valuemax={Math.round(points[1] * 100)}
          aria-valuenow={Math.round(height * 100)}
          aria-valuetext={`${Math.round(height * 100)} percent of screen`}
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            pointerStartRef.current = null;
          }}
          onClick={() => {
            if (ignoreClickRef.current || isSidePanel()) return;
            selectSnap(snapIndex === 0 ? points.length - 1 : 0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp" || event.key === "ArrowRight") {
              event.preventDefault();
              selectSnap(Math.min(points.length - 1, snapIndex + 1));
            } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
              event.preventDefault();
              selectSnap(Math.max(0, snapIndex - 1));
            } else if (event.key === "Home") {
              event.preventDefault();
              selectSnap(0);
            } else if (event.key === "End") {
              event.preventDefault();
              selectSnap(points.length - 1);
            }
          }}
          className={cn(
            "flex min-h-11 min-w-16 cursor-row-resize touch-none items-center justify-center rounded-[var(--r-2)]",
            "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary,var(--accent))]",
            "forced-colors:focus-visible:outline-[Highlight]",
            "[&>span]:h-1 [&>span]:w-10 [&>span]:rounded-full [&>span]:bg-[var(--ink-3)]",
            "[@media(max-height:500px)]:cursor-col-resize"
          )}
        >
          <span aria-hidden="true" />
        </div>
        <button
          type="button"
          onClick={() => {
            if (!preventClose) onClose();
          }}
          aria-label={`Close ${title ?? ariaLabel ?? "panel"}`}
          disabled={preventClose}
          className={cn(
            "absolute right-2 top-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--r-2)]",
            "text-[var(--text-secondary,var(--ink-2))] hover:bg-[var(--bg-subtle,var(--surface-raised))] hover:text-[var(--text-primary,var(--ink-1))]",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary,var(--accent))]",
            "forced-colors:focus-visible:outline-[Highlight] disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
          )}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
      {title ? (
        <div className="shrink-0 border-b border-[var(--border-subtle,var(--hairline))] px-4 pb-3">
          <h2
            id={resolvedLabelledBy}
            className="font-editorial text-[length:var(--step-2)] font-medium leading-snug text-[var(--text-primary,var(--ink-1))]"
          >
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-[length:var(--step--1)] text-[var(--text-secondary,var(--ink-2))]">
              {description}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] pt-1">
        {children}
      </div>
    </dialog>
  );
}

export const Drawer = Sheet;
export type DrawerProps = SheetProps;
export type DrawerVariant = SheetVariant;
