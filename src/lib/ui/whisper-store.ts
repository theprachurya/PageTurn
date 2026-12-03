export type WhisperTone = "neutral" | "accent" | "error";

export interface WhisperItem {
  id: string;
  message: string;
  tone: WhisperTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs: number;
  persistent: boolean;
}

export interface WhisperOptions {
  id?: string;
  tone?: WhisperTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
  persistent?: boolean;
}

export type WhisperListener = (items: WhisperItem[]) => void;

export interface WhisperStoreConfig {
  maxVisible?: number;
  defaultDurationMs?: number;
  autoSchedule?: boolean;
  now?: () => number;
}

export interface WhisperStore {
  show(message: string, options?: WhisperOptions): string;
  info(message: string, options?: Omit<WhisperOptions, "tone">): string;
  error(message: string, options?: Omit<WhisperOptions, "tone">): string;
  dismiss(id: string): void;
  clear(): void;
  pause(id?: string): void;
  resume(id?: string): void;
  getItems(): WhisperItem[];
  getPendingCount(): number;
  subscribe(listener: WhisperListener): () => void;
  dispose(): void;
}

interface TimerState {
  timerId: ReturnType<typeof setTimeout> | null;
  startedAt: number | null;
  remainingMs: number;
  itemPaused: boolean;
}

const DEFAULT_MAX_VISIBLE = 3;
const DEFAULT_DURATION_MS = 3600;
const MIN_DURATION_MS = 200;

function finiteInteger(value: number | undefined, fallback: number): number {
  return Number.isFinite(value) ? Math.floor(value as number) : fallback;
}

function finiteDuration(value: number | undefined, fallback: number): number {
  return Number.isFinite(value) ? Math.max(MIN_DURATION_MS, value as number) : fallback;
}

export function createWhisperStore(config: WhisperStoreConfig = {}): WhisperStore {
  const maxVisible = Math.max(1, finiteInteger(config.maxVisible, DEFAULT_MAX_VISIBLE));
  const defaultDurationMs = finiteDuration(config.defaultDurationMs, DEFAULT_DURATION_MS);
  const autoSchedule = config.autoSchedule ?? true;
  const now = config.now ?? (() => Date.now());

  let visible: WhisperItem[] = [];
  let pending: WhisperItem[] = [];
  let sequence = 0;
  let globallyPaused = false;
  let disposed = false;
  const timers = new Map<string, TimerState>();
  const listeners = new Set<WhisperListener>();

  function cloneItems(items: WhisperItem[]): WhisperItem[] {
    return items.map((item) => ({ ...item }));
  }

  function notify() {
    const snapshot = cloneItems(visible);
    listeners.forEach((listener) => {
      listener(cloneItems(snapshot));
    });
  }

  function clearTimer(id: string) {
    const state = timers.get(id);
    if (state?.timerId !== null && state?.timerId !== undefined) {
      clearTimeout(state.timerId);
      state.timerId = null;
    }
  }

  function scheduleItem(item: WhisperItem, remainingMsOverride?: number) {
    clearTimer(item.id);

    if (item.persistent) {
      timers.delete(item.id);
      return;
    }

    const prevState = timers.get(item.id);
    const remainingMs = Math.max(0, remainingMsOverride ?? prevState?.remainingMs ?? item.durationMs);
    const itemPaused = prevState?.itemPaused ?? false;

    const state: TimerState = {
      timerId: null,
      startedAt: null,
      remainingMs,
      itemPaused,
    };
    timers.set(item.id, state);

    if (!autoSchedule || globallyPaused || itemPaused) {
      return;
    }

    if (remainingMs === 0) {
      dismiss(item.id);
      return;
    }

    state.startedAt = now();
    state.timerId = setTimeout(() => {
      dismiss(item.id);
    }, remainingMs);
  }

  function pauseTimerState(id: string, markItemPaused: boolean) {
    const state = timers.get(id);
    if (!state) return;

    if (markItemPaused) {
      state.itemPaused = true;
    }

    if (state.timerId !== null) {
      clearTimeout(state.timerId);
      state.timerId = null;
      if (state.startedAt !== null) {
        const elapsed = Math.max(0, now() - state.startedAt);
        state.remainingMs = Math.max(0, state.remainingMs - elapsed);
        state.startedAt = null;
      }
    }
  }

  function promoteFromQueue() {
    while (visible.length < maxVisible && pending.length > 0) {
      const next = pending.shift();
      if (!next) break;
      visible = [...visible, next];
      scheduleItem(next, next.durationMs);
    }
  }

  function nextId(): string {
    sequence += 1;
    return `whisper-${sequence}`;
  }

  function show(message: string, options: WhisperOptions = {}): string {
    const id = options.id ?? nextId();
    if (disposed) return id;

    const item: WhisperItem = {
      id,
      message,
      tone: options.tone ?? "neutral",
      actionLabel: options.actionLabel,
      onAction: options.onAction,
      durationMs: finiteDuration(options.durationMs, defaultDurationMs),
      persistent: options.persistent ?? false,
    };

    const visibleIdx = visible.findIndex((entry) => entry.id === id);
    if (visibleIdx !== -1) {
      visible = visible.map((entry, idx) => (idx === visibleIdx ? item : entry));
      scheduleItem(item, item.durationMs);
      notify();
      return id;
    }

    const pendingIdx = pending.findIndex((entry) => entry.id === id);
    if (pendingIdx !== -1) {
      pending = pending.map((entry, idx) => (idx === pendingIdx ? item : entry));
      return id;
    }

    if (visible.length < maxVisible) {
      visible = [...visible, item];
      scheduleItem(item, item.durationMs);
      notify();
    } else {
      pending = [...pending, item];
    }

    return id;
  }

  function info(message: string, options?: Omit<WhisperOptions, "tone">): string {
    return show(message, { ...options, tone: "neutral" });
  }

  function error(message: string, options?: Omit<WhisperOptions, "tone">): string {
    return show(message, { ...options, tone: "error" });
  }

  function dismiss(id: string): void {
    if (disposed) return;

    const wasVisible = visible.some((item) => item.id === id);
    const wasPending = pending.some((item) => item.id === id);

    if (!wasVisible && !wasPending) return;

    clearTimer(id);
    timers.delete(id);

    if (wasVisible) {
      visible = visible.filter((item) => item.id !== id);
      promoteFromQueue();
      notify();
      return;
    }

    pending = pending.filter((item) => item.id !== id);
  }

  function clear(): void {
    const hadVisibleItems = visible.length > 0;

    for (const id of timers.keys()) {
      clearTimer(id);
    }
    timers.clear();
    visible = [];
    pending = [];
    globallyPaused = false;
    if (hadVisibleItems) notify();
  }

  function pause(id?: string): void {
    if (id !== undefined) {
      pauseTimerState(id, true);
      return;
    }

    globallyPaused = true;
    for (const item of visible) {
      pauseTimerState(item.id, false);
    }
  }

  function resume(id?: string): void {
    if (id !== undefined) {
      const state = timers.get(id);
      if (!state) return;
      state.itemPaused = false;
      const item = visible.find((entry) => entry.id === id);
      if (item) {
        scheduleItem(item, state.remainingMs);
      }
      return;
    }

    globallyPaused = false;
    for (const item of [...visible]) {
      const state = timers.get(item.id);
      if (state && !state.itemPaused) {
        scheduleItem(item, state.remainingMs);
      }
    }
  }

  function getItems(): WhisperItem[] {
    return cloneItems(visible);
  }

  function getPendingCount(): number {
    return pending.length;
  }

  function subscribe(listener: WhisperListener): () => void {
    if (disposed) {
      listener([]);
      return () => undefined;
    }

    listeners.add(listener);
    listener(cloneItems(visible));
    return () => {
      listeners.delete(listener);
    };
  }

  function dispose(): void {
    if (disposed) return;

    for (const id of timers.keys()) {
      clearTimer(id);
    }
    timers.clear();
    visible = [];
    pending = [];
    globallyPaused = false;
    disposed = true;
    listeners.clear();
  }

  return {
    show,
    info,
    error,
    dismiss,
    clear,
    pause,
    resume,
    getItems,
    getPendingCount,
    subscribe,
    dispose,
  };
}

export const whisper: WhisperStore = createWhisperStore();
