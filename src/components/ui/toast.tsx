"use client";

import { useEffect, useId, useSyncExternalStore, type ReactNode } from "react";
import { ToastContainer } from "@/components/ui/toast-container";
import { Whisper } from "@/components/ui/whisper";
import { toast, type ToastItem, type ToastType } from "@/lib/toast";
import {
  whisper,
  type WhisperItem,
  type WhisperOptions,
  type WhisperStore,
  type WhisperTone,
} from "@/lib/ui/whisper-store";

export {
  toast,
  whisper,
  type ToastItem,
  type ToastType,
  type WhisperItem,
  type WhisperOptions,
  type WhisperStore,
  type WhisperTone,
};

let mountedViewportIds: string[] = [];
const viewportListeners = new Set<() => void>();

function notifyViewportListeners() {
  viewportListeners.forEach((listener) => listener());
}

function subscribeViewports(listener: () => void) {
  viewportListeners.add(listener);
  return () => {
    viewportListeners.delete(listener);
  };
}

function registerViewport(id: string) {
  if (!mountedViewportIds.includes(id)) {
    mountedViewportIds = [...mountedViewportIds, id];
    notifyViewportListeners();
  }
  return () => {
    const next = mountedViewportIds.filter((item) => item !== id);
    if (next.length !== mountedViewportIds.length) {
      mountedViewportIds = next;
      notifyViewportListeners();
    }
  };
}

export interface ToastViewportProps {
  showToasts?: boolean;
  showWhisper?: boolean;
  whisperStore?: WhisperStore;
  label?: string;
  className?: string;
}

export function ToastViewport({
  showToasts = true,
  showWhisper = true,
  whisperStore = whisper,
  label = "Notifications",
  className,
}: ToastViewportProps) {
  const viewportId = useId();

  useEffect(() => {
    return registerViewport(viewportId);
  }, [viewportId]);

  const isPrimaryViewport = useSyncExternalStore(
    subscribeViewports,
    () => mountedViewportIds[0] === viewportId,
    () => false
  );

  if (!isPrimaryViewport) {
    return null;
  }

  return (
    <>
      {showToasts ? <ToastContainer /> : null}
      {showWhisper ? (
        <Whisper store={whisperStore} label={label} className={className} />
      ) : null}
    </>
  );
}

export interface ToastProviderProps extends ToastViewportProps {
  children: ReactNode;
  viewport?: boolean;
}

export function ToastProvider({
  children,
  viewport = true,
  showToasts = true,
  showWhisper = true,
  whisperStore = whisper,
  label = "Notifications",
  className,
}: ToastProviderProps) {
  return (
    <>
      {children}
      {viewport ? (
        <ToastViewport
          showToasts={showToasts}
          showWhisper={showWhisper}
          whisperStore={whisperStore}
          label={label}
          className={className}
        />
      ) : null}
    </>
  );
}
