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
import { toast } from "@/lib/toast";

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
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refreshOfflineTelemetry = useCallback(async () => {
    const [cacheStats, pending] = await Promise.all([getCacheStats(), pendingCount()]);
    setCachedBooksCount(cacheStats.cachedCount);
    setMaxCacheCapacity(cacheStats.maxCapacity);
    setQueuedActionsCount(pending);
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
        supabase
          .from("profiles")
          .select("daily_goal_minutes")
          .eq("id", user.id)
          .single(),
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
      toast.success("Data exported successfully");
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
    if (!confirm("Remove all locally cached EPUB files? Books remain safely stored in your cloud library.")) {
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
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-7 h-7 border-2 border-zinc-800 border-t-gold-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-8 py-8 text-zinc-100">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-zinc-100 mb-1">Settings</h1>
        <p className="text-zinc-500 text-sm">Customize your reading experience & account</p>
      </div>

      {/* Account Section */}
      <div className="card rounded-xl p-6 mb-4">
        <div className="flex items-center gap-2 mb-4">
          <UserIcon className="w-4 h-4 text-gold-500" />
          <h2 className="text-base font-semibold text-zinc-100">Account</h2>
        </div>
        <div className="space-y-4">
          <div>
            <label className="text-[11px] text-zinc-500 font-mono mb-1.5 block uppercase tracking-wider">
              Email Address
            </label>
            <div className="px-4 py-2.5 rounded-lg bg-[#08080a] border border-[#1f1f23] text-zinc-300 text-sm font-mono">
              {email}
            </div>
          </div>
        </div>
      </div>

      {/* Reading Goal Section */}
      <div className="card rounded-xl p-6 mb-4">
        <div className="flex items-center gap-2 mb-4">
          <Target className="w-4 h-4 text-gold-500" />
          <h2 className="text-base font-semibold text-zinc-100">Daily Reading Goal</h2>
        </div>
        <div className="space-y-4">
          <div>
            <label className="text-[11px] text-zinc-500 font-mono mb-2 block uppercase tracking-wider">
              Target Minutes per Day
            </label>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min={5}
                max={180}
                step={5}
                value={dailyGoal}
                onChange={(e) => setDailyGoal(Number(e.target.value))}
                className="flex-1 accent-gold-500 cursor-pointer"
              />
              <div className="w-14 text-center px-3 py-1.5 rounded-lg bg-gold-500/8 border border-gold-500/15 text-gold-400 font-semibold text-sm font-mono">
                {dailyGoal}m
              </div>
            </div>
            <div className="flex justify-between text-[11px] text-zinc-600 font-mono mt-1.5">
              <span>5 min</span>
              <span>3 hrs</span>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-zinc-950 font-semibold text-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saved ? "Saved ✓" : "Save Changes"}
          </button>
        </div>
      </div>

      {/* Offline Storage & Sync Section */}
      <div className="card rounded-xl p-6 mb-4">
        <div className="flex items-center gap-2 mb-4">
          <HardDrive className="w-4 h-4 text-gold-500" />
          <h2 className="text-base font-semibold text-zinc-100">Offline Storage & Sync</h2>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="p-3.5 rounded-lg bg-[#08080a] border border-[#1f1f23]">
            <p className="text-[11px] font-mono text-zinc-500 uppercase">Cached EPUBs</p>
            <p className="text-lg font-bold font-mono text-zinc-100 mt-1">
              {cachedBooksCount}{" "}
              <span className="text-xs font-normal text-zinc-500">/ {maxCacheCapacity} LRU</span>
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#08080a] border border-[#1f1f23]">
            <p className="text-[11px] font-mono text-zinc-500 uppercase">Pending Sync Queue</p>
            <p className="text-lg font-bold font-mono text-gold-400 mt-1">
              {queuedActionsCount}{" "}
              <span className="text-xs font-normal text-zinc-500">queued</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleSyncNow}
            disabled={syncingNow}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-800/60 border border-zinc-700/60 text-zinc-200 font-medium text-sm hover:bg-zinc-700/60 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {syncingNow ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {syncingNow ? "Syncing..." : "Sync Pending Now"}
          </button>

          <button
            type="button"
            onClick={handleClearCache}
            disabled={clearingCache || cachedBooksCount === 0}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-800/60 border border-zinc-700/60 text-zinc-300 font-medium text-sm hover:bg-zinc-700/60 transition-colors disabled:opacity-40 cursor-pointer"
          >
            {clearingCache ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Clear EPUB Cache
          </button>
        </div>
      </div>

      {/* Data Section */}
      <div className="card rounded-xl p-6 mb-4">
        <div className="flex items-center gap-2 mb-4">
          <Download className="w-4 h-4 text-gold-500" />
          <h2 className="text-base font-semibold text-zinc-100">Export Data</h2>
        </div>
        <div className="space-y-4">
          <div>
            <p className="text-xs text-zinc-500 leading-relaxed mb-4">
              Download a complete JSON backup of your account data, or export your highlights, notes,
              and bookmarks as clean Markdown for Obsidian or Notion.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleExportData}
              disabled={exporting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-800/60 border border-zinc-700/60 text-zinc-200 font-medium text-sm hover:bg-zinc-700/60 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {exporting ? "Exporting..." : "Export to JSON"}
            </button>

            <button
              type="button"
              onClick={handleExportMarkdown}
              disabled={exportingMarkdown}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-800/60 border border-zinc-700/60 text-zinc-200 font-medium text-sm hover:bg-zinc-700/60 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {exportingMarkdown ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              {exportingMarkdown ? "Exporting..." : "Export Notes (Markdown)"}
            </button>
          </div>
        </div>
      </div>

      {/* Sign Out */}
      <div className="card rounded-xl border-red-950/40 p-6">
        <button
          onClick={handleSignOut}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-950/30 border border-red-900/40 text-red-400/80 font-medium text-sm hover:bg-red-900/30 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
