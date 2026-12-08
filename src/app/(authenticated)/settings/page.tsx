"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Download,
  FileText,
  HardDrive,
  LogOut,
  Palette,
  RefreshCw,
  Save,
  Target,
  Trash2,
  Type,
  User as UserIcon,
} from "lucide-react";
import { exportAllUserData } from "@/app/actions/stats.actions";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useTheme } from "@/components/theme/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Segmented, type SegmentedOption } from "@/components/ui/segmented";
import { SkeletonBlock, SkeletonLine } from "@/components/ui/skeleton";
import { DEFAULT_YEARLY_BOOK_GOAL } from "@/lib/chronicle-helpers";
import { clearEpubCache, getCacheStats } from "@/lib/epub-cache";
import { formatAnnotationsMarkdown, type ExportPayload } from "@/lib/export-markdown";
import {
  appliedStore,
  bookmarksStore,
  clearQueue,
  flushQueue,
  highlightsStore,
  pendingCount,
  positionStore,
} from "@/lib/offline-queue";
import { createClient } from "@/lib/supabase/client";
import {
  fetchCloudProfileState,
  saveCloudYearlyGoal,
} from "@/app/actions/profile.actions";
import {
  getStoredYearlyGoal,
  hydrateStoredYearlyGoal,
  saveStoredYearlyGoal,
  subscribeStoredYearlyGoal,
} from "@/lib/yearly-goal-store";
import { setLocalUserScope } from "@/lib/local-user-scope";
import type { UiFontPreference } from "@/lib/theme";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const DAILY_PRESETS = [15, 30, 45, 60, 90] as const;
const YEARLY_PRESETS = [12, 24, 36, 52] as const;

const UI_FONT_OPTIONS: readonly SegmentedOption<UiFontPreference>[] = [
  { value: "sans", label: "Plus Jakarta Sans" },
  { value: "serif", label: "Newsreader Serif" },
];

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

function SettingsSkeleton() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-6">
      <div className="space-y-2 border-b border-[var(--border-subtle)] pb-6">
        <SkeletonLine width="1/4" height="sm" />
        <SkeletonLine width="1/3" height="lg" />
        <SkeletonLine width="1/2" height="md" />
      </div>

      <SkeletonBlock className="h-56" />
      <SkeletonBlock className="h-64" />
      <SkeletonBlock className="h-48" />
      <SkeletonBlock className="h-40" />
      <SkeletonBlock className="h-36" />
    </div>
  );
}

const LINK_BUTTON_CLASSES = cn(
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[var(--r-2)] border border-[var(--hairline-strong,var(--border-subtle))]",
  "bg-[var(--bg-surface)] px-3.5 py-1.5 text-[length:var(--step--1)] font-medium text-[var(--text-primary)]",
  "hover:bg-[var(--bg-subtle)] hover:border-[var(--ink-3)] transition-colors",
  "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]"
);

export default function SettingsPage() {
  const router = useRouter();
  const { resolvedTheme, uiFont, setUiFont } = useTheme();

  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [dailyGoal, setDailyGoal] = useState(60);
  const [yearlyGoalInput, setYearlyGoalInput] = useState(
    String(DEFAULT_YEARLY_BOOK_GOAL)
  );
  const [yearlyGoalError, setYearlyGoalError] = useState<string | undefined>(
    undefined
  );

  const [savingGoals, setSavingGoals] = useState(false);
  const [goalsSaved, setGoalsSaved] = useState(false);

  const [cachedBooksCount, setCachedBooksCount] = useState(0);
  const [maxCacheCapacity, setMaxCacheCapacity] = useState(10);
  const [queuedActionsCount, setQueuedActionsCount] = useState(0);
  const [syncingNow, setSyncingNow] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [clearCacheDialogOpen, setClearCacheDialogOpen] = useState(false);

  const [exportingJson, setExportingJson] = useState(false);
  const [exportingMarkdown, setExportingMarkdown] = useState(false);

  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const refreshOfflineTelemetry = useCallback(async () => {
    const [cacheStats, pending] = await Promise.all([
      getCacheStats(),
      pendingCount(),
    ]);
    setCachedBooksCount(cacheStats.cachedCount);
    setMaxCacheCapacity(cacheStats.maxCapacity);
    setQueuedActionsCount(pending);
  }, []);

  useEffect(() => {
    const syncYearlyFromStorage = () => {
      setYearlyGoalInput(String(getStoredYearlyGoal()));
    };
    syncYearlyFromStorage();
    return subscribeStoredYearlyGoal(syncYearlyFromStorage);
  }, []);

  useEffect(() => {
    let ignore = false;

    async function loadSettings() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user || ignore) {
          if (!ignore) {
            await refreshOfflineTelemetry();
            setLoading(false);
          }
          return;
        }

        setEmail(user.email || "");

        const [{ data: profile }, cloudProfile] = await Promise.all([
          supabase
            .from("profiles")
            .select("daily_goal_minutes")
            .eq("id", user.id)
            .maybeSingle(),
          fetchCloudProfileState().catch(
            (): { supported: boolean; profile: null; yearlyBookGoal?: number } => ({
              supported: false,
              profile: null,
            })
          ),
          refreshOfflineTelemetry(),
        ]);

        if (ignore) return;
        if (profile && typeof profile.daily_goal_minutes === "number") {
          setDailyGoal(profile.daily_goal_minutes);
        }
        if (cloudProfile.supported && typeof cloudProfile.yearlyBookGoal === "number") {
          const syncedGoal = hydrateStoredYearlyGoal(cloudProfile.yearlyBookGoal);
          setYearlyGoalInput(String(syncedGoal));
        }
      } catch (err) {
        console.error("Failed to load settings:", err);
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    void loadSettings();
    return () => {
      ignore = true;
    };
  }, [refreshOfflineTelemetry]);

  const handleUiFontChange = (nextFont: UiFontPreference) => {
    setUiFont(nextFont);
    toast.success(
      nextFont === "serif"
        ? "Workspace typography switched to Newsreader Serif"
        : "Workspace typography switched to Plus Jakarta Sans"
    );
  };

  const handleSaveGoals = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setYearlyGoalError(undefined);

    const parsedYearly = Number(yearlyGoalInput);
    if (
      !Number.isFinite(parsedYearly) ||
      !Number.isInteger(parsedYearly) ||
      parsedYearly < 1 ||
      parsedYearly > 365
    ) {
      setYearlyGoalError("Enter a whole number between 1 and 365 books.");
      return;
    }

    const savedYearly = saveStoredYearlyGoal(parsedYearly);
    setYearlyGoalInput(String(savedYearly));

    setSavingGoals(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Sign in to sync your daily goal to your account");
        return;
      }

      const { error } = await supabase
        .from("profiles")
        .upsert({ id: user.id, daily_goal_minutes: dailyGoal });

      if (error) throw error;
      void saveCloudYearlyGoal(savedYearly).catch(() => {});

      setGoalsSaved(true);
      toast.success("Reading goals updated");
      setTimeout(() => setGoalsSaved(false), 2000);
    } catch (err) {
      console.error("Failed to save reading goals:", err);
      toast.error("Yearly goal saved locally, but daily goal failed to sync");
    } finally {
      setSavingGoals(false);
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

  const handleConfirmClearCache = async () => {
    setClearingCache(true);
    try {
      await clearEpubCache();
      await refreshOfflineTelemetry();
      setClearCacheDialogOpen(false);
      toast.success("Local EPUB cache cleared");
    } catch {
      toast.error("Failed to clear local EPUB cache");
    } finally {
      setClearingCache(false);
    }
  };

  const handleExportJson = async () => {
    setExportingJson(true);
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
      console.error("Failed to export JSON backup:", err);
      toast.error("Failed to export data. Please try again.");
    } finally {
      setExportingJson(false);
    }
  };

  const handleExportMarkdown = async () => {
    setExportingMarkdown(true);
    try {
      const data = (await exportAllUserData()) as unknown as ExportPayload;
      const markdown = formatAnnotationsMarkdown(data);
      const dateStamp = new Date().toISOString().split("T")[0];
      triggerDownload(
        `pageturn-notes-${dateStamp}.md`,
        markdown,
        "text/markdown"
      );
      toast.success("Highlights & bookmarks exported as Markdown");
    } catch (err) {
      console.error("Failed to export Markdown notes:", err);
      toast.error("Failed to export Markdown notes.");
    } finally {
      setExportingMarkdown(false);
    }
  };

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      setLocalUserScope(null);
      await Promise.allSettled([
        clearEpubCache(),
        clearQueue(),
        positionStore.clear(),
        bookmarksStore.clear(),
        highlightsStore.clear(),
        appliedStore.clear(),
        supabase.auth.signOut(),
      ]);
      setSignOutDialogOpen(false);
      router.push("/");
    } finally {
      setSigningOut(false);
    }
  };

  if (loading) {
    return <SettingsSkeleton />;
  }

  const resolvedThemeLabel =
    resolvedTheme === "dark"
      ? "Midnight Study"
      : resolvedTheme === "sepia"
        ? "Warm Sepia"
        : "Archival Light";

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-6">
      {/* Page Intro */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
            Workspace Preferences
          </p>
          <h1 className="font-editorial text-[length:var(--step-4)] font-medium tracking-tight leading-[1.08] text-[var(--text-primary)]">
            Settings
          </h1>
          <p className="text-[length:var(--step-0)] text-[var(--text-secondary)] max-w-[54ch]">
            Theme atmosphere, workspace typography, reading targets, offline vault, and data portability.
          </p>
        </div>

        <Link href="/profile" className={LINK_BUTTON_CLASSES}>
          <BookOpen className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>Reader&apos;s Study</span>
          <ArrowUpRight className="size-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
        </Link>
      </div>

      {/* Appearance & Typography */}
      <Card variant="surface">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Palette className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <CardTitle as="h2">Appearance &amp; Typography</CardTitle>
            </div>
            <Badge tone="neutral" size="sm">
              Active: {resolvedThemeLabel}
            </Badge>
          </div>
          <CardDescription>
            Choose your reading environment palette and workspace typeface across PageTurn.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="space-y-2.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Color Palette
            </p>
            <ThemeToggle variant="segmented" ariaLabel="Color palette" />
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Type className="size-4 text-[var(--accent-sage)]" aria-hidden="true" />
                  <p
                    id="ui-font-label"
                    className="text-sm font-medium text-[var(--text-primary)]"
                  >
                    UI Typography Preference
                  </p>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Switch interface labels and navigation between humanist sans and literary serif.
                </p>
              </div>

              <Segmented
                ariaLabelledBy="ui-font-label"
                size="sm"
                options={UI_FONT_OPTIONS}
                value={uiFont}
                onValueChange={handleUiFontChange}
              />
            </div>

            <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[var(--text-secondary)]">
                Current workspace voice:{" "}
                <strong className="font-medium text-[var(--text-primary)]">
                  {uiFont === "serif" ? "Newsreader Literary Serif" : "Plus Jakarta Sans"}
                </strong>
              </span>
              <span className="font-editorial italic text-sm text-[var(--text-primary)]">
                &ldquo;A room without books is like a body without a soul.&rdquo;
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reading Goals */}
      <Card variant="surface">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <CardTitle as="h2">Reading Goals</CardTitle>
            </div>
            <Link
              href="/chronicle"
              className="inline-flex items-center gap-1 font-mono text-xs text-[var(--accent-primary)] hover:underline"
            >
              <span>View in The Chronicle</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <CardDescription>
            Daily focus target syncs to your Supabase profile. Yearly book target stays synced with The Chronicle.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSaveGoals} className="space-y-6">
            {/* Daily Goal */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Daily Reading Minutes
                </span>
                <Badge tone="accent" size="md">
                  {dailyGoal}m / day
                </Badge>
              </div>

              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min={5}
                  max={180}
                  step={5}
                  aria-label="Daily reading goal in minutes"
                  value={dailyGoal}
                  onChange={(event) => setDailyGoal(Number(event.target.value))}
                  className="flex-1 cursor-pointer accent-[var(--accent-primary)]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {DAILY_PRESETS.map((preset) => {
                  const active = dailyGoal === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDailyGoal(preset)}
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-mono border transition-colors cursor-pointer",
                        active
                          ? "bg-[var(--text-primary)] text-[var(--bg-canvas)] border-transparent font-medium"
                          : "bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--hairline-strong)]"
                      )}
                    >
                      {preset}m
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Yearly Books Goal */}
            <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <Input
                  label="Yearly Books Challenge"
                  type="number"
                  min={1}
                  max={365}
                  step={1}
                  value={yearlyGoalInput}
                  onChange={(event) => {
                    setYearlyGoalInput(event.target.value);
                    if (yearlyGoalError) setYearlyGoalError(undefined);
                  }}
                  error={yearlyGoalError}
                  hint="Stored locally and synced with your Chronicle ring."
                />

                <div className="space-y-1.5 sm:pt-6">
                  <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                    Quick Targets
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {YEARLY_PRESETS.map((preset) => {
                      const active = Number(yearlyGoalInput) === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setYearlyGoalInput(String(preset));
                            setYearlyGoalError(undefined);
                          }}
                          className={cn(
                            "px-3 py-1 rounded-full text-xs font-mono border transition-colors cursor-pointer",
                            active
                              ? "bg-[var(--text-primary)] text-[var(--bg-canvas)] border-transparent font-medium"
                              : "bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--hairline-strong)]"
                          )}
                        >
                          {preset} books
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
              <span className="text-xs text-[var(--text-secondary)]">
                {goalsSaved ? "Changes saved to your study." : "Save to update both daily and annual targets."}
              </span>
              <Button
                type="submit"
                variant="strong"
                loading={savingGoals}
                icon={goalsSaved ? <Check /> : <Save />}
                className="w-full sm:w-auto"
              >
                {goalsSaved ? "Saved" : "Save Goals"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Offline Vault & Sync */}
      <Card variant="surface">
        <CardHeader>
          <div className="flex items-center gap-2">
            <HardDrive className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <CardTitle as="h2">Offline Vault &amp; Sync</CardTitle>
          </div>
          <CardDescription>
            Manage locally cached EPUB files and replay queued offline progress or marginalia.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Cached EPUBs
              </p>
              <p className="mt-1 font-editorial text-2xl font-medium text-[var(--text-primary)] tabular-nums">
                {cachedBooksCount}{" "}
                <span className="font-mono text-xs font-normal text-[var(--text-secondary)]">
                  / {maxCacheCapacity} LRU
                </span>
              </p>
            </div>

            <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Pending Queue
              </p>
              <p className="mt-1 font-editorial text-2xl font-medium text-[var(--accent-primary)] tabular-nums">
                {queuedActionsCount}{" "}
                <span className="font-mono text-xs font-normal text-[var(--text-secondary)]">
                  {queuedActionsCount === 1 ? "action" : "actions"}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5">
            <Button
              variant="standard"
              loading={syncingNow}
              icon={<RefreshCw />}
              onClick={handleSyncNow}
              className="w-full sm:w-auto"
            >
              {syncingNow ? "Syncing..." : "Sync Pending Now"}
            </Button>

            <Button
              variant="standard"
              disabled={clearingCache || cachedBooksCount === 0}
              icon={<Trash2 />}
              onClick={() => setClearCacheDialogOpen(true)}
              className="w-full sm:w-auto"
            >
              Clear Local Cache
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Data Portability */}
      <Card variant="surface">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Download className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <CardTitle as="h2">Data Portability</CardTitle>
          </div>
          <CardDescription>
            Download a complete JSON archive of your reading history or export highlights and bookmarks as Markdown.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5">
            <Button
              variant="standard"
              loading={exportingJson}
              icon={<Download />}
              onClick={handleExportJson}
              className="w-full sm:w-auto"
            >
              {exportingJson ? "Exporting..." : "Export JSON Backup"}
            </Button>

            <Button
              variant="standard"
              loading={exportingMarkdown}
              icon={<FileText />}
              onClick={handleExportMarkdown}
              className="w-full sm:w-auto"
            >
              {exportingMarkdown ? "Exporting..." : "Export Notes (Markdown)"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Account & Session */}
      <Card variant="surface">
        <CardHeader>
          <div className="flex items-center gap-2">
            <UserIcon className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <CardTitle as="h2">Account &amp; Session</CardTitle>
          </div>
          <CardDescription>
            Your signed-in credentials, Reader&apos;s Study profile, and browser session controls.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-3)]">
              Signed in as
            </p>
            <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 font-mono text-sm text-[var(--text-primary)] break-all">
              {email || "Unavailable offline"}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Browser Session &amp; Offline Stores
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Signing out clears locally cached EPUBs and offline IndexedDB stores on this browser.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link href="/profile" className={LINK_BUTTON_CLASSES}>
                <BookOpen className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Open Reader&apos;s Study</span>
              </Link>

              <Button
                variant="danger"
                icon={<LogOut />}
                onClick={() => setSignOutDialogOpen(true)}
              >
                Sign Out
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Clear Cache Confirmation Modal */}
      <ModalDialog
        open={clearCacheDialogOpen}
        onClose={() => setClearCacheDialogOpen(false)}
        preventClose={clearingCache}
        title="Clear Local EPUB Cache?"
        description="Your books and annotations remain safely stored in your cloud library."
        size="sm"
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            This will remove {cachedBooksCount} cached{" "}
            {cachedBooksCount === 1 ? "volume" : "volumes"} from browser storage. You can re-download any book whenever you open it online.
          </p>

          <div className="flex items-center justify-end gap-2">
            <Button
              variant="quiet"
              disabled={clearingCache}
              onClick={() => setClearCacheDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={clearingCache}
              icon={<Trash2 />}
              onClick={handleConfirmClearCache}
            >
              Clear Cache
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Sign Out Confirmation Modal */}
      <ModalDialog
        open={signOutDialogOpen}
        onClose={() => setSignOutDialogOpen(false)}
        preventClose={signingOut}
        title="Sign Out of PageTurn?"
        description="Local offline storage on this browser will be cleared."
        size="sm"
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Cached EPUB files, offline reading positions, and pending local queue entries in this browser will be cleared before ending your session.
          </p>

          <div className="flex items-center justify-end gap-2">
            <Button
              variant="quiet"
              disabled={signingOut}
              onClick={() => setSignOutDialogOpen(false)}
            >
              Stay Signed In
            </Button>
            <Button
              variant="danger"
              loading={signingOut}
              icon={<LogOut />}
              onClick={handleConfirmSignOut}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
