"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  LogOut,
  Save,
  Target,
  User as UserIcon,
  Loader2,
  Download,
  FileText,
  HardDrive,
  RefreshCw,
  Trash2,
  Sun,
  Moon,
  Monitor,
  Check,
} from "lucide-react";
import { exportAllUserData } from "@/app/actions/stats.actions";
import { clearEpubCache, getCacheStats } from "@/lib/epub-cache";
import {
  clearQueue,
  flushQueue,
  pendingCount,
  positionStore,
  bookmarksStore,
  highlightsStore,
  appliedStore,
} from "@/lib/offline-queue";
import { formatAnnotationsMarkdown, type ExportPayload } from "@/lib/export-markdown";
import {
  applyColorScheme,
  getResolvedColorScheme,
  getStoredColorScheme,
  subscribeColorScheme,
  type ColorSchemePreference,
} from "@/lib/theme";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function SettingsPage() {
  const [dailyGoal, setDailyGoal] = useState(60);
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportingMarkdown, setExportingMarkdown] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [cachedBooksCount, setCachedBooksCount] = useState(0);
  const [maxCacheCapacity, setMaxCacheCapacity] = useState(10);
  const [queuedActionsCount, setQueuedActionsCount] = useState(0);
  const [colorSchemePref, setColorSchemePref] = useState<ColorSchemePreference>("system");
  const [systemSchemeLabel, setSystemSchemeLabel] = useState<"Light" | "Dark">("Light");
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refreshOfflineTelemetry = useCallback(async () => {
    const [cacheStats, pending] = await Promise.all([getCacheStats(), pendingCount()]);
    setCachedBooksCount(cacheStats.cachedCount);
    setMaxCacheCapacity(cacheStats.maxCapacity);
    setQueuedActionsCount(pending);
  }, []);

  useEffect(() => {
    const syncScheme = () => {
      setColorSchemePref(getStoredColorScheme());
      setSystemSchemeLabel(getResolvedColorScheme("system") === "dark" ? "Dark" : "Light");
    };
    syncScheme();
    return subscribeColorScheme(syncScheme);
  }, []);

  useEffect(() => {
    let ignore = false;

    async function loadSettings() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || ignore) {
        if (!ignore) setLoading(false);
        return;
      }

      setEmail(user.email || "");

      const [{ data: profile }] = await Promise.all([
        supabase.from("profiles").select("daily_goal_minutes").eq("id", user.id).single(),
        refreshOfflineTelemetry(),
      ]);

      if (ignore) return;
      if (profile) setDailyGoal(profile.daily_goal_minutes);
      setLoading(false);
    }

    void loadSettings();
    return () => {
      ignore = true;
    };
  }, [refreshOfflineTelemetry]);

  const handleSelectAppearance = (pref: ColorSchemePreference) => {
    applyColorScheme(pref);
    setColorSchemePref(pref);
    setSystemSchemeLabel(getResolvedColorScheme("system") === "dark" ? "Dark" : "Light");
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("profiles")
        .upsert({ id: user.id, daily_goal_minutes: dailyGoal });

      if (error) throw error;

      setSaved(true);
      toast.success("Daily reading goal updated");
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Failed to save settings:", err);
      toast.error("Failed to save daily goal");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await Promise.allSettled([
      clearEpubCache(),
      clearQueue(),
      positionStore.clear(),
      bookmarksStore.clear(),
      highlightsStore.clear(),
      appliedStore.clear(),
      supabase.auth.signOut(),
    ]);
    router.push("/");
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const data = await exportAllUserData();
      const dateStamp = new Date().toISOString().split("T")[0];
      triggerDownload(
        `pageturn-export-${dateStamp}.json`,
        JSON.stringify(data, null, 2),
        "application/json"
      );
      toast.success("Backup exported as JSON");
    } catch (err) {
      console.error("Failed to export data:", err);
      toast.error("Failed to export data. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const handleExportMarkdown = async () => {
    setExportingMarkdown(true);
    try {
      const data = (await exportAllUserData()) as unknown as ExportPayload;
      const markdown = formatAnnotationsMarkdown(data);
      const dateStamp = new Date().toISOString().split("T")[0];
      triggerDownload(`pageturn-notes-${dateStamp}.md`, markdown, "text/markdown");
      toast.success("Highlights & bookmarks exported as Markdown");
    } catch (err) {
      console.error("Failed to export Markdown notes:", err);
      toast.error("Failed to export Markdown notes.");
    } finally {
      setExportingMarkdown(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncingNow(true);
    try {
      const result = await flushQueue();
      await refreshOfflineTelemetry();
      if (result.remaining === 0) {
        toast.success(
          result.succeeded > 0
            ? `Synced ${result.succeeded} pending change(s)`
            : "All reading data is already synced"
        );
      } else {
        toast.error(`${result.remaining} change(s) still waiting for network`);
      }
    } catch {
      toast.error("Sync failed. Please check your connection.");
    } finally {
      setSyncingNow(false);
    }
  };

  const handleClearCache = async () => {
    if (
      !confirm(
        "Remove all locally cached EPUB files? Books remain safely stored in your cloud library."
      )
    ) {
      return;
    }
    setClearingCache(true);
    try {
      await clearEpubCache();
      await refreshOfflineTelemetry();
      toast.success("Local EPUB cache cleared");
    } catch {
      toast.error("Failed to clear local EPUB cache");
    } finally {
      setClearingCache(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--pt-accent)]" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-5 sm:px-8 py-7 sm:py-10 space-y-6">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-[var(--pt-ink)]">
          Preferences
        </h1>
        <p className="text-sm text-[var(--pt-ink-muted)] mt-1">
          Appearance, reading goal, offline vault, and data portability.
        </p>
      </div>

      {/* Appearance Override (System / Light / Dark) */}
      <section className="pt-surface rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-editorial text-xl font-medium text-[var(--pt-ink)]">
            Studio Appearance
          </h2>
          <p className="text-xs text-[var(--pt-ink-muted)] mt-0.5">
            Follow your system preference or lock Daylight Linen or Nocturnal Ink.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              {
                id: "system" as const,
                label: `System (${systemSchemeLabel})`,
                icon: Monitor,
              },
              { id: "light" as const, label: "Daylight Linen", icon: Sun },
              { id: "dark" as const, label: "Nocturnal Ink", icon: Moon },
            ] as const
          ).map((option) => {
            const Icon = option.icon;
            const active = colorSchemePref === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => handleSelectAppearance(option.id)}
                aria-pressed={active}
                className={cn(
                  "flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-[var(--pt-accent-soft)] border-[var(--pt-accent)] text-[var(--pt-accent)] font-semibold"
                    : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{option.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Account */}
      <section className="pt-surface rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <UserIcon className="w-4 h-4 text-[var(--pt-accent)]" />
          <h2 className="font-editorial text-xl font-medium text-[var(--pt-ink)]">Account</h2>
        </div>
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--pt-ink-subtle)] mb-1.5">
            Signed in as
          </p>
          <div className="px-4 py-2.5 rounded-xl bg-[var(--pt-bg)] border border-[var(--pt-border)] text-sm font-mono text-[var(--pt-ink)]">
            {email || "Unavailable offline"}
          </div>
        </div>
      </section>

      {/* Daily Goal */}
      <section className="pt-surface rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-[var(--pt-accent)]" />
          <h2 className="font-editorial text-xl font-medium text-[var(--pt-ink)]">
            Daily Reading Goal
          </h2>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={5}
              max={180}
              step={5}
              aria-label="Daily reading goal in minutes"
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="flex-1 cursor-pointer"
            />
            <div className="w-16 text-center px-3 py-1.5 rounded-full bg-[var(--pt-accent-soft)] text-[var(--pt-accent)] font-semibold text-xs font-mono tabular-nums">
              {dailyGoal}m
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[15, 30, 45, 60, 90].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDailyGoal(preset)}
                className={cn(
                  "px-3 py-1 rounded-full text-xs font-mono border transition-colors cursor-pointer",
                  dailyGoal === preset
                    ? "bg-[var(--pt-ink)] text-[var(--pt-bg)] border-transparent font-medium"
                    : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                )}
              >
                {preset}m
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[var(--pt-accent-ink)] font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : saved ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{saved ? "Saved" : "Save Goal"}</span>
          </button>
        </div>
      </section>

      {/* Offline Vault & Sync */}
      <section className="pt-surface rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-[var(--pt-accent)]" />
          <h2 className="font-editorial text-xl font-medium text-[var(--pt-ink)]">
            Offline Vault &amp; Sync
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-[var(--pt-bg)] border border-[var(--pt-border)]">
            <p className="text-[11px] font-mono uppercase text-[var(--pt-ink-subtle)]">
              Cached EPUBs
            </p>
            <p className="text-xl font-editorial font-medium text-[var(--pt-ink)] mt-1 tabular-nums">
              {cachedBooksCount}{" "}
              <span className="text-xs font-mono text-[var(--pt-ink-muted)]">
                / {maxCacheCapacity} LRU
              </span>
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--pt-bg)] border border-[var(--pt-border)]">
            <p className="text-[11px] font-mono uppercase text-[var(--pt-ink-subtle)]">
              Pending Queue
            </p>
            <p className="text-xl font-editorial font-medium text-[var(--pt-accent)] mt-1 tabular-nums">
              {queuedActionsCount}{" "}
              <span className="text-xs font-mono text-[var(--pt-ink-muted)]">actions</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleSyncNow}
            disabled={syncingNow}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--pt-surface-raised)] border border-[var(--pt-border)] hover:border-[var(--pt-border-strong)] text-xs font-medium text-[var(--pt-ink)] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {syncingNow ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{syncingNow ? "Syncing..." : "Sync Pending Now"}</span>
          </button>

          <button
            type="button"
            onClick={handleClearCache}
            disabled={clearingCache || cachedBooksCount === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--pt-surface-raised)] border border-[var(--pt-border)] hover:border-[var(--pt-border-strong)] text-xs font-medium text-[var(--pt-ink-muted)] transition-colors disabled:opacity-40 cursor-pointer"
          >
            {clearingCache ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            <span>Clear Local Cache</span>
          </button>
        </div>
      </section>

      {/* Export Data */}
      <section className="pt-surface rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Download className="w-4 h-4 text-[var(--pt-accent)]" />
          <h2 className="font-editorial text-xl font-medium text-[var(--pt-ink)]">
            Export Library Data
          </h2>
        </div>
        <p className="text-xs text-[var(--pt-ink-muted)] leading-relaxed">
          Download a complete JSON archive of your reading history or export highlights and bookmarks as Markdown.
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportData}
            disabled={exporting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--pt-surface-raised)] border border-[var(--pt-border)] hover:border-[var(--pt-border-strong)] text-xs font-medium text-[var(--pt-ink)] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{exporting ? "Exporting..." : "Export JSON Backup"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={exportingMarkdown}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--pt-surface-raised)] border border-[var(--pt-border)] hover:border-[var(--pt-border-strong)] text-xs font-medium text-[var(--pt-ink)] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {exportingMarkdown ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            <span>{exportingMarkdown ? "Exporting..." : "Export Notes (Markdown)"}</span>
          </button>
        </div>
      </section>

      {/* Sign Out */}
      <div className="pt-surface rounded-2xl p-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[var(--pt-ink)]">Session</p>
          <p className="text-xs text-[var(--pt-ink-muted)]">
            Clears local offline storage on this browser when signing out.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-red-500/35 bg-red-500/10 text-[var(--pt-danger)] text-xs font-medium hover:bg-red-500/20 transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
