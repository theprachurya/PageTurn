"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ModalDialogSize = "sm" | "md" | "lg" | "full";

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  showCloseButton?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  preventClose?: boolean;
  size?: ModalDialogSize;
  className?: string;
  children: ReactNode;
}

const SIZE_CLASSES: Record<ModalDialogSize, string> = {
  sm: cn(
    "!m-0 !h-dvh !max-h-dvh !w-screen !max-w-none !rounded-none",
    "md:!m-auto md:!h-auto md:!max-h-[calc(100dvh_-_2rem)] md:!w-[calc(100vw_-_2rem)]",
    "md:!max-w-[24rem] md:!rounded-[var(--r-3)]"
  ),
  md: cn(
    "!m-0 !h-dvh !max-h-dvh !w-screen !max-w-none !rounded-none",
    "md:!m-auto md:!h-auto md:!max-h-[calc(100dvh_-_2rem)] md:!w-[calc(100vw_-_2rem)]",
    "md:!max-w-[40rem] md:!rounded-[var(--r-3)]"
  ),
  lg: cn(
    "!m-0 !h-dvh !max-h-dvh !w-screen !max-w-none !rounded-none",
    "md:!m-auto md:!h-auto md:!max-h-[calc(100dvh_-_2rem)] md:!w-[calc(100vw_-_2rem)]",
    "md:!max-w-[52rem] md:!rounded-[var(--r-3)]"
  ),
  full: cn(
    "!m-0 !h-dvh !max-h-dvh !w-screen !max-w-none !rounded-none",
    "md:!m-auto md:!h-auto md:!max-h-[calc(100dvh_-_2rem)] md:!w-[calc(100vw_-_2rem)]",
    "md:!max-w-[64rem] md:!rounded-[var(--r-3)]"
  ),
};

function isPointInsideDialog(
  dialog: HTMLDialogElement,
  clientX: number,
  clientY: number
) {
  const rect = dialog.getBoundingClientRect();
  return (
    rect.top <= clientY &&
    clientY <= rect.bottom &&
    rect.left <= clientX &&
    clientX <= rect.right
  );
}

export function ModalDialog({
  open,
  onClose,
  title,
  description,
  showCloseButton = true,
  ariaLabel,
  ariaLabelledBy,
  preventClose = false,
  size = "md",
  className,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closedByPropRef = useRef(false);
  const pointerStartedInsideRef = useRef(false);
  const generatedTitleId = useId();
  const resolvedLabelledBy = ariaLabelledBy ?? (title ? generatedTitleId : undefined);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      closedByPropRef.current = true;
      dialog.close();
    }
  }, [open]);

  const maxWidth =
    size === "sm"
      ? "24rem"
      : size === "md"
        ? "40rem"
        : size === "lg"
          ? "52rem"
          : undefined;

  return (
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel ?? (resolvedLabelledBy ? undefined : "Dialog")}
      aria-labelledby={resolvedLabelledBy}
      data-size={size}
      onCancel={(event) => {
        event.preventDefault();
        if (!preventClose) onClose();
      }}
      onPointerDown={(event) => {
        pointerStartedInsideRef.current = isPointInsideDialog(
          event.currentTarget,
          event.clientX,
          event.clientY
        );
      }}
      onClick={(event) => {
        const startedInside = pointerStartedInsideRef.current;
        pointerStartedInsideRef.current = false;
        if (startedInside || event.target !== event.currentTarget || preventClose) {
          return;
        }
        if (!isPointInsideDialog(event.currentTarget, event.clientX, event.clientY)) {
          onClose();
        }
      }}
      onClose={() => {
        if (closedByPropRef.current) {
          closedByPropRef.current = false;
          return;
        }
        if (open && !preventClose) onClose();
      }}
      className={cn(
        "pt-dialog overscroll-contain bg-[var(--bg-surface,var(--surface))] text-[var(--text-primary,var(--ink-1))] border-[var(--hairline-strong,var(--border-subtle))]",
        SIZE_CLASSES[size],
        className
      )}
      style={maxWidth ? { maxWidth } : undefined}
    >
      {title ? (
        <div className="flex max-h-[inherit] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle,var(--hairline))] px-5 py-4">
            <div className="min-w-0 space-y-1">
              <h2
                id={resolvedLabelledBy}
                className="font-editorial text-[length:var(--step-2)] font-medium leading-snug text-[var(--text-primary,var(--ink-1))]"
              >
                {title}
              </h2>
              {description ? (
                <p className="text-[length:var(--step--1)] text-[var(--text-secondary,var(--ink-2))]">
                  {description}
                </p>
              ) : null}
            </div>
            {showCloseButton ? (
              <button
                type="button"
                onClick={() => {
                  if (!preventClose) onClose();
                }}
                disabled={preventClose}
                aria-label={`Close ${title}`}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--r-2)] text-[var(--text-secondary,var(--ink-2))] transition-colors hover:bg-[var(--bg-subtle,var(--surface-raised))] hover:text-[var(--text-primary,var(--ink-1))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary,var(--accent))] disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
            {children}
          </div>
        </div>
      ) : (
        children
      )}
    </dialog>
  );
}

export const Modal = ModalDialog;
export const Dialog = ModalDialog;

export type ModalProps = ModalDialogProps;
export type DialogProps = ModalDialogProps;
export type ModalSize = ModalDialogSize;
export type DialogSize = ModalDialogSize;
