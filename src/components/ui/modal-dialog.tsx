"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type ModalDialogSize = "sm" | "md" | "full";

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  preventClose?: boolean;
  size?: ModalDialogSize;
  className?: string;
  children: React.ReactNode;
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
  full: cn(
    "!m-0 !h-dvh !max-h-dvh !w-screen !max-w-none !rounded-none",
    "md:!m-auto md:!h-auto md:!max-h-[calc(100dvh_-_2rem)] md:!w-[calc(100vw_-_2rem)]",
    "md:!max-w-[64rem] md:!rounded-[var(--r-3)]"
  ),
};

export function ModalDialog({
  open,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  preventClose = false,
  size = "md",
  className,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closedByPropRef = useRef(false);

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
    size === "sm" ? "24rem" : size === "md" ? "40rem" : undefined;

  return (
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel ?? (ariaLabelledBy ? undefined : "Dialog")}
      aria-labelledby={ariaLabelledBy}
      data-size={size}
      onCancel={(event) => {
        event.preventDefault();
        if (!preventClose) onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget || preventClose) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const clickedInside =
          rect.top <= event.clientY &&
          event.clientY <= rect.bottom &&
          rect.left <= event.clientX &&
          event.clientX <= rect.right;
        if (!clickedInside) onClose();
      }}
      onClose={() => {
        if (closedByPropRef.current) {
          closedByPropRef.current = false;
          return;
        }
        if (open && !preventClose) onClose();
      }}
      className={cn("pt-dialog", SIZE_CLASSES[size], className)}
      style={maxWidth ? { maxWidth } : undefined}
    >
      {children}
    </dialog>
  );
}
