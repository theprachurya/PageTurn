import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createWhisperStore, type WhisperItem } from "../src/lib/ui/whisper-store";

describe("Whisper Store", () => {
  const activeStores: Array<ReturnType<typeof createWhisperStore>> = [];

  function makeStore(config?: Parameters<typeof createWhisperStore>[0]) {
    const store = createWhisperStore(config);
    activeStores.push(store);
    return store;
  }

  afterEach(() => {
    while (activeStores.length > 0) {
      activeStores.pop()?.dispose();
    }
  });

  it("enqueues whispers with default and custom metadata", () => {
    const store = makeStore({ autoSchedule: false });
    let actionTriggered = false;

    const firstId = store.info("Saved on this device.");
    const secondId = store.error("Sync could not reach the server.", {
      actionLabel: "Retry",
      onAction: () => {
        actionTriggered = true;
      },
      persistent: true,
    });
    const thirdId = store.show("Marked passage.", { tone: "accent", durationMs: 2500 });

    const items = store.getItems();
    assert.equal(items.length, 3);
    assert.deepEqual(
      items.map((item) => ({ id: item.id, message: item.message, tone: item.tone })),
      [
        { id: firstId, message: "Saved on this device.", tone: "neutral" },
        { id: secondId, message: "Sync could not reach the server.", tone: "error" },
        { id: thirdId, message: "Marked passage.", tone: "accent" },
      ]
    );
    assert.equal(items[1].persistent, true);
    assert.equal(items[1].actionLabel, "Retry");
    items[1].onAction?.();
    assert.equal(actionTriggered, true);
    assert.equal(items[2].durationMs, 2500);
  });

  it("notifies subscribers immediately and on mutations until unsubscribed", () => {
    const store = makeStore({ autoSchedule: false });
    const snapshots: WhisperItem[][] = [];

    const unsubscribe = store.subscribe((items) => {
      snapshots.push(items);
    });

    const id = store.info("Bookmark added.");
    store.dismiss(id);
    unsubscribe();
    store.info("After unsubscribe.");

    assert.equal(snapshots.length, 3);
    assert.equal(snapshots[0].length, 0);
    assert.equal(snapshots[1].length, 1);
    assert.equal(snapshots[1][0].message, "Bookmark added.");
    assert.equal(snapshots[2].length, 0);
  });

  it("dismisses by id and clears all visible and queued items", () => {
    const store = makeStore({ autoSchedule: false, maxVisible: 2 });

    const a = store.info("First");
    const b = store.info("Second");
    store.info("Third");

    assert.deepEqual(
      store.getItems().map((item) => item.id),
      [a, b]
    );
    assert.equal(store.getPendingCount(), 1);

    store.dismiss("missing-id");
    assert.equal(store.getItems().length, 2);

    store.dismiss(a);
    assert.deepEqual(
      store.getItems().map((item) => item.message),
      ["Second", "Third"]
    );
    assert.equal(store.getPendingCount(), 0);

    store.clear();
    assert.equal(store.getItems().length, 0);
    assert.equal(store.getPendingCount(), 0);
  });

  it("enforces FIFO queue cap and updates matching ids in place", () => {
    const store = makeStore({ autoSchedule: false, maxVisible: 3 });

    store.show("1 change waiting", { id: "sync", tone: "neutral" });
    store.show("Second");
    store.show("Third");
    store.show("Fourth");
    store.show("Fifth");

    // Updating an existing id refreshes it in place without duplicating
    store.show("2 changes waiting", { id: "sync", tone: "accent" });

    assert.deepEqual(
      store.getItems().map((item) => item.message),
      ["2 changes waiting", "Second", "Third"]
    );
    assert.equal(store.getItems()[0].tone, "accent");
    assert.equal(store.getPendingCount(), 2);

    store.dismiss("sync");
    assert.deepEqual(
      store.getItems().map((item) => item.message),
      ["Second", "Third", "Fourth"]
    );
    assert.equal(store.getPendingCount(), 1);
  });

  it("starts the timeout for a queued whisper when it becomes visible", async () => {
    const store = makeStore({ autoSchedule: true, maxVisible: 1 });
    store.show("First", { id: "first", durationMs: 200 });
    store.show("Second", { id: "second", durationMs: 500 });

    await new Promise((resolve) => setTimeout(resolve, 260));
    assert.deepEqual(
      store.getItems().map((item) => item.id),
      ["second"]
    );

    await new Promise((resolve) => setTimeout(resolve, 280));
    assert.deepEqual(
      store.getItems().map((item) => item.id),
      ["second"]
    );

    await new Promise((resolve) => setTimeout(resolve, 240));
    assert.equal(store.getItems().length, 0);
  });

  it("preserves a paused item's timer on update and clears global pause", async () => {
    const store = makeStore({ autoSchedule: true });
    const id = store.show("Sync waiting", { id: "sync", durationMs: 200 });

    store.pause(id);
    store.show("Sync is still waiting", { id, durationMs: 200 });
    await new Promise((resolve) => setTimeout(resolve, 240));
    assert.equal(store.getItems()[0]?.message, "Sync is still waiting");

    store.resume(id);
    await new Promise((resolve) => setTimeout(resolve, 240));
    assert.equal(store.getItems().length, 0);

    store.pause();
    store.clear();
    store.show("Next notice", { id: "next", durationMs: 200 });
    await new Promise((resolve) => setTimeout(resolve, 240));
    assert.equal(store.getItems().length, 0);
  });

  it("keeps subscriber snapshots isolated and disposes timers idempotently", () => {
    const store = makeStore({ autoSchedule: false });
    const stop = store.subscribe((items) => {
      if (items[0]) items[0].message = "Changed by subscriber";
    });
    const observedMessages: string[] = [];
    const stopObserver = store.subscribe((items) => {
      if (items[0]) observedMessages.push(items[0].message);
    });

    const id = store.show("Original message", { id: "notice" });
    assert.equal(store.getItems()[0]?.message, "Original message");
    assert.deepEqual(observedMessages, ["Original message"]);
    assert.equal(id, "notice");

    stop();
    stopObserver();
    store.dispose();
    store.dispose();
    assert.equal(store.getItems().length, 0);
    assert.equal(store.show("After disposal"), "whisper-1");
    assert.equal(store.getItems().length, 0);
  });

  it("auto-dismisses after durationMs and preserves remaining time across pause and resume", async () => {
    let clock = 1000;
    const store = makeStore({
      autoSchedule: true,
      defaultDurationMs: 250,
      now: () => clock,
    });

    const id = store.show("Opening chapter", { durationMs: 200 });
    assert.equal(store.getItems().length, 1);

    await new Promise((resolve) => setTimeout(resolve, 60));
    clock = 1060;
    store.pause(id);

    await new Promise((resolve) => setTimeout(resolve, 180));
    // Must still be present because it was paused after 60ms with 140ms remaining
    assert.equal(store.getItems().length, 1);

    clock = 2000;
    store.resume(id);

    await new Promise((resolve) => setTimeout(resolve, 50));
    // Still visible after 50ms of the remaining 140ms
    assert.equal(store.getItems().length, 1);

    await new Promise((resolve) => setTimeout(resolve, 130));
    assert.equal(store.getItems().length, 0);
  });

  it("does not auto-dismiss persistent whispers and supports global pause/resume", async () => {
    let clock = 0;
    const store = makeStore({
      autoSchedule: true,
      now: () => clock,
    });

    store.show("Persistent notice", { persistent: true, durationMs: 200 });
    store.show("Transient notice", { durationMs: 200 });

    store.pause();
    clock = 500;
    await new Promise((resolve) => setTimeout(resolve, 220));
    assert.equal(store.getItems().length, 2);

    store.resume();
    await new Promise((resolve) => setTimeout(resolve, 240));
    assert.deepEqual(
      store.getItems().map((item) => item.message),
      ["Persistent notice"]
    );
  });
});
