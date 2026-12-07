import Link from "next/link";
import { ArrowLeft, BookOpen, Compass } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)] pt-paper-grain flex flex-col justify-between px-5 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-3 rounded-[var(--r-2)] pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-2)] bg-[var(--accent-primary)] text-[var(--accent-ink)] font-editorial text-lg font-semibold shadow-sm"
          >
            P
          </span>
          <span className="font-editorial text-xl font-medium tracking-tight text-[var(--text-primary)]">
            PageTurn
          </span>
        </Link>

        <ThemeToggle variant="compact" />
      </div>

      <main id="main-content" className="mx-auto w-full max-w-xl my-auto py-12">
        <EmptyState
          variant="surface"
          eyebrow="Error 404"
          icon={<Compass className="size-5" aria-hidden="true" />}
          sentence="This page has slipped from the folio."
          description="The shelf, edition, or marginalia archive you requested could not be found or may have moved."
          action={
            <Link
              href="/shelf"
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-5 py-2.5",
                "border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]",
                "text-[length:var(--step-0)] font-medium leading-tight hover:bg-[var(--accent-hover)] hover:border-[var(--accent-hover)] transition-colors motion-reduce:transition-none",
                "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]",
                "forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
              )}
            >
              <BookOpen className="size-4 shrink-0" aria-hidden="true" />
              <span>Return to Reading Desk</span>
            </Link>
          }
          secondaryAction={
            <Link
              href="/"
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-5 py-2.5",
                "border border-[var(--hairline-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]",
                "text-[length:var(--step-0)] font-medium leading-tight hover:bg-[var(--bg-subtle)] transition-colors motion-reduce:transition-none",
                "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]",
                "forced-colors:border-[ButtonBorder]"
              )}
            >
              <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
          }
        />
      </main>

      <div className="mx-auto w-full max-w-5xl text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
          PageTurn Personal EPUB Reading Studio
        </p>
      </div>
    </div>
  );
}
