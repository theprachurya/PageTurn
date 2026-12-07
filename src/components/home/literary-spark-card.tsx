"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Copy, Quote, RefreshCw, Timer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatQuoteCitation } from "@/lib/export-markdown";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export interface SalonHighlightItem {
  id: string;
  book_id: string;
  text: string;
  note: string | null;
  created_at: string;
  bookTitle: string | null;
  bookAuthor: string | null;
}

export interface LiterarySparkCardProps {
  highlights: SalonHighlightItem[];
  className?: string;
}

interface SparkEntry {
  id: string;
  text: string;
  author: string;
  title: string;
  note?: string | null;
  source: "highlight" | "classic";
  bookId?: string;
}

const CURATED_SPARKS: readonly SparkEntry[] = [
  {
    id: "spark-woolf",
    text: "The only advice, indeed, that one person can give another about reading is to take no advice, to follow your own instincts, to use your own reason, to come to your own conclusions.",
    author: "Virginia Woolf",
    title: "The Common Reader",
    source: "classic",
  },
  {
    id: "spark-thoreau",
    text: "Books are the treasured wealth of the world and the fit inheritance of generations and nations.",
    author: "Henry David Thoreau",
    title: "Walden",
    source: "classic",
  },
  {
    id: "spark-austen",
    text: "I declare after all there is no enjoyment like reading! How much sooner one tires of any thing than of a book!",
    author: "Jane Austen",
    title: "Pride and Prejudice",
    source: "classic",
  },
  {
    id: "spark-aurelius",
    text: "You have power over your mind, not outside events. Realize this, and you will find strength.",
    author: "Marcus Aurelius",
    title: "Meditations",
    source: "classic",
  },
  {
    id: "spark-montaigne",
    text: "Books are the best provision I have found for this human journey.",
    author: "Michel de Montaigne",
    title: "Essays",
    source: "classic",
  },
  {
    id: "spark-dickinson",
    text: "There is no Frigate like a Book to take us Lands away.",
    author: "Emily Dickinson",
    title: "Poems",
    source: "classic",
  },
  {
    id: "spark-seneca",
    text: "Leisure without study is death: it is a tomb for the living man.",
    author: "Seneca",
    title: "Letters from a Stoic",
    source: "classic",
  },
  {
    id: "spark-shelley",
    text: "Nothing contributes so much to tranquillize the mind as a steady purpose, a point on which the soul may fix its intellectual eye.",
    author: "Mary Shelley",
    title: "Frankenstein",
    source: "classic",
  },
];

export function LiterarySparkCard({ highlights, className }: LiterarySparkCardProps) {
  const [sparkIndex, setSparkIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const sparks = useMemo<SparkEntry[]>(() => {
    const userSparks: SparkEntry[] = highlights
      .filter((hl) => hl.text.trim().length > 0)
      .map((hl) => ({
        id: `hl-${hl.id}`,
        text: hl.text.trim(),
        author: hl.bookAuthor?.trim() || "Saved Passage",
        title: hl.bookTitle?.trim() || "Personal Library",
        note: hl.note,
        source: "highlight",
        bookId: hl.book_id,
      }));

    if (userSparks.length === 0) {
      return [...CURATED_SPARKS];
    }

    // Interleave user highlights and curated classics so cycling feels varied
    const mixed: SparkEntry[] = [];
    const maxLen = Math.max(userSparks.length, CURATED_SPARKS.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (i < userSparks.length) mixed.push(userSparks[i]);
      if (i < CURATED_SPARKS.length) mixed.push(CURATED_SPARKS[i]);
    }
    return mixed;
  }, [highlights]);

  const activeSpark = sparks[sparkIndex % sparks.length] ?? CURATED_SPARKS[0];

  const handleNextSpark = () => {
    setCopied(false);
    setSparkIndex((prev) => (prev + 1) % sparks.length);
  };

  const handleCopyCitation = async () => {
    const citation = formatQuoteCitation({
      text: activeSpark.text,
      note: activeSpark.note,
      title: activeSpark.title,
      author: activeSpark.author,
    });
    if (!citation) return;

    try {
      await navigator.clipboard.writeText(citation);
      setCopied(true);
      toast.success("Citation copied to clipboard");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Clipboard access unavailable");
    }
  };

  return (
    <section aria-labelledby="literary-spark-heading" className={className}>
      <Card variant="surface" padding="lg" className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-12 size-56 rounded-full opacity-45 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, color-mix(in oklab, var(--accent-sage) 15%, transparent), transparent 72%)",
          }}
        />

        <div className="relative z-10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2">
              <Quote className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2
                id="literary-spark-heading"
                className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--text-secondary)]"
              >
                Daily Literary Spark
              </h2>
            </div>

            <Badge tone={activeSpark.source === "highlight" ? "sage" : "neutral"} size="sm">
              {activeSpark.source === "highlight" ? "Your Marginalia" : "Archival Quote"}
            </Badge>
          </div>

          <figure className="space-y-3.5">
            <blockquote className="pt-pull-quote font-editorial italic text-[length:var(--step-2)] sm:text-[length:var(--step-3)] leading-[1.35] text-[var(--text-primary)] max-w-[var(--measure-page)]">
              &ldquo;{activeSpark.text}&rdquo;
            </blockquote>

            {activeSpark.note?.trim() ? (
              <p className="max-w-[var(--measure-page)] border-l-2 border-[var(--accent-primary)] pl-3 text-[length:var(--step--1)] leading-relaxed text-[var(--text-secondary)]">
                {activeSpark.note.trim()}
              </p>
            ) : null}

            <figcaption className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--text-secondary)]">
              <span>{activeSpark.author}</span>
              {activeSpark.title ? (
                <>
                  <span>, </span>
                  <span className="italic">{activeSpark.title}</span>
                </>
              ) : null}
            </figcaption>
          </figure>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="standard"
                size="sm"
                icon={<RefreshCw className="size-3.5" />}
                onClick={handleNextSpark}
              >
                Next spark
              </Button>
              <Button
                variant="quiet"
                size="sm"
                icon={copied ? <Check className="size-3.5 text-[var(--accent-sage)]" /> : <Copy className="size-3.5" />}
                onClick={() => void handleCopyCitation()}
              >
                {copied ? "Copied" : "Copy citation"}
              </Button>
            </div>

            <Link
              href="/studio"
              className={cn(
                "inline-flex min-h-9 [@media(pointer:coarse)]:min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-4 py-1.5",
                "border border-[var(--hairline-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]",
                "text-[length:var(--step--1)] font-medium leading-tight",
                "hover:bg-[var(--surface-sunken)] hover:border-[var(--ink-3)] transition-colors motion-reduce:transition-none",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                "forced-colors:border-[ButtonBorder]"
              )}
            >
              <Timer className="size-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span>Start Focus Session</span>
            </Link>
          </div>
        </div>
      </Card>
    </section>
  );
}
