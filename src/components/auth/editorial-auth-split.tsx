"use client";

import { Suspense, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CloudOff,
  Eye,
  EyeOff,
  Lock,
  Mail,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export type AuthMode = "login" | "register";

export interface EditorialAuthQuote {
  text: string;
  author: string;
  source: string;
}

export interface EditorialAuthSplitProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  quote?: EditorialAuthQuote;
  children: ReactNode;
}

const DEFAULT_QUOTE: EditorialAuthQuote = {
  text: "Books are the treasured wealth of the world and the fit inheritance of generations and nations.",
  author: "Henry David Thoreau",
  source: "Walden",
};

const STUDIO_SPECS = [
  {
    title: "Offline EPUB Vault",
    detail: "Cache full volumes locally in IndexedDB and keep reading without a signal.",
    icon: CloudOff,
  },
  {
    title: "Portable Marginalia",
    detail: "Collect color-and-shape highlights, notes, and clean Markdown citations.",
    icon: BookOpen,
  },
] as const;

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

function GoogleMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="size-4 shrink-0"
    >
      <path
        d="M21.805 12.23c0-.72-.065-1.41-.185-2.075H12v3.925h5.505a4.706 4.706 0 0 1-2.04 3.088v2.566h3.3c1.93-1.778 3.04-4.396 3.04-7.504Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.76 0 5.074-.915 6.765-2.466l-3.3-2.566c-.915.613-2.085.975-3.465.975-2.662 0-4.916-1.798-5.721-4.215H2.87v2.648A9.997 9.997 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.279 13.728A6.01 6.01 0 0 1 5.965 12c0-.6.107-1.183.314-1.728V7.624H2.87A9.997 9.997 0 0 0 2 12c0 1.613.386 3.14 1.07 4.376l3.209-2.648Z"
        fill="#FBBC05"
      />
      <path
        d="M12 6.057c1.501 0 2.848.516 3.908 1.53l2.931-2.93C17.07 3.005 14.756 2 12 2A9.997 9.997 0 0 0 2.87 7.624l3.409 2.648C7.084 7.855 9.338 6.057 12 6.057Z"
        fill="#EA4335"
      />
    </svg>
  );
}

function BookSpinesMotif() {
  const spines = [
    {
      title: "WALDEN",
      bg: "#274137",
      ink: "#F2EDE3",
      foil: "#D8A45C",
      height: "h-28",
      tilt: "",
    },
    {
      title: "ESSAYS",
      bg: "#6F3324",
      ink: "#F7F1E7",
      foil: "#E8C488",
      height: "h-32",
      tilt: "",
    },
    {
      title: "FOLIO IV",
      bg: "#243547",
      ink: "#F0EDE6",
      foil: "#C79A63",
      height: "h-26",
      tilt: "",
    },
    {
      title: "MARGINALIA",
      bg: "#5C4928",
      ink: "#F6F0E4",
      foil: "#E4BE7A",
      height: "h-30",
      tilt: "origin-bottom-left rotate-[5deg] ml-1.5",
    },
  ] as const;

  return (
    <div
      aria-hidden="true"
      className="flex items-end gap-2 px-1 pt-2 select-none"
    >
      {spines.map((spine) => (
        <div
          key={spine.title}
          className={cn(
            "relative flex w-10 sm:w-11 shrink-0 flex-col items-center justify-between overflow-hidden rounded-[3px] py-2.5 shadow-[0_10px_22px_-12px_var(--shadow-color)]",
            spine.height,
            spine.tilt
          )}
          style={{ backgroundColor: spine.bg, color: spine.ink }}
        >
          <span
            className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-black/35 to-transparent"
          />
          <span
            className="pointer-events-none absolute inset-y-0 right-0 w-1 bg-gradient-to-l from-white/15 to-transparent"
          />
          <span className="h-0.5 w-6 rounded-full opacity-80" style={{ backgroundColor: spine.foil }} />
          <span
            className="font-mono text-[8px] tracking-[0.2em] opacity-90"
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          >
            {spine.title}
          </span>
          <span className="h-0.5 w-6 rounded-full opacity-80" style={{ backgroundColor: spine.foil }} />
        </div>
      ))}
      <div className="mb-0.5 ml-2 hidden sm:flex flex-1 flex-col gap-1.5 border-b border-[var(--hairline-strong)] pb-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-3)]">
          Archival Shelf
        </span>
        <span className="text-xs text-[var(--text-secondary)]">
          Clothbound EPUB editions
        </span>
      </div>
    </div>
  );
}

export function EditorialAuthSplit({
  eyebrow,
  title,
  subtitle,
  quote = DEFAULT_QUOTE,
  children,
}: EditorialAuthSplitProps) {
  return (
    <div className="min-h-[100dvh] grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-x-clip">
      {/* Left / Bottom Editorial Panel on Mobile */}
      <aside
        aria-label="PageTurn reading atelier"
        className="order-2 lg:order-1 lg:col-span-6 relative flex flex-col justify-between gap-8 border-t lg:border-t-0 lg:border-r border-[var(--border-subtle)] bg-[var(--bg-subtle)] pt-paper-grain p-6 sm:p-10 lg:p-12"
      >
        <div className="hidden lg:flex items-center justify-between gap-4">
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
            <span className="flex flex-col">
              <span className="font-editorial text-xl font-medium leading-none tracking-tight text-[var(--text-primary)]">
                PageTurn
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-3)] mt-1">
                Reading Atelier
              </span>
            </span>
          </Link>

          <ThemeToggle variant="compact" />
        </div>

        <div className="my-auto space-y-6 py-2 max-w-xl">
          <BookSpinesMotif />

          <Card variant="surface" padding="lg" className="relative overflow-hidden">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--ink-3)]">
                Ex Libris Specimen
              </span>
              <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                Folio IV
              </span>
            </div>

            <blockquote className="mt-4 font-editorial text-[length:var(--step-2)] sm:text-[length:var(--step-3)] leading-[1.22] text-[var(--text-primary)] pt-pull-quote">
              &ldquo;{quote.text}&rdquo;
            </blockquote>

            <p className="mt-4 text-xs font-mono text-[var(--text-secondary)]">
              {quote.author},{" "}
              <cite className="not-italic font-editorial italic text-[length:var(--step-0)] text-[var(--text-primary)]">
                {quote.source}
              </cite>
            </p>
          </Card>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-stagger" aria-label="Reading studio specifications">
            {STUDIO_SPECS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-3.5 py-3"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--accent-primary)]"
                  >
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[length:var(--step--1)] font-medium text-[var(--text-primary)] leading-snug">
                      {item.title}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-0.5">
                      {item.detail}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="font-mono text-[11px] text-[var(--ink-3)]">
          Private shelves, portable notes, zero distractions.
        </p>
      </aside>

      {/* Right / Primary Form Panel (First above fold on mobile) */}
      <main
        id="main-content"
        className="order-1 lg:order-2 lg:col-span-6 flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-5 py-7 sm:px-10 sm:py-10 lg:px-14"
      >
        <div className="w-full max-w-md space-y-6 pt-enter">
          <div className="flex lg:hidden items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <Link
              href="/"
              className="inline-flex min-h-10 items-center gap-2.5 rounded-[var(--r-2)] pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--r-2)] bg-[var(--accent-primary)] text-[var(--accent-ink)] font-editorial text-base font-semibold shadow-sm"
              >
                P
              </span>
              <span className="font-editorial text-lg font-medium tracking-tight text-[var(--text-primary)]">
                PageTurn
              </span>
            </Link>
            <ThemeToggle variant="compact" />
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
              {eyebrow}
            </p>
            <h1 className="font-editorial text-[length:var(--step-3)] sm:text-[length:var(--step-4)] font-medium leading-[1.08] tracking-tight text-[var(--text-primary)]">
              {title}
            </h1>
            <p className="text-[length:var(--step--1)] sm:text-[length:var(--step-0)] leading-relaxed text-[var(--text-secondary)]">
              {subtitle}
            </p>
          </div>

          {children}

          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <Link
              href="/"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--r-1)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Back to landing page</span>
            </Link>
            <span className="font-mono text-[11px] text-[var(--ink-3)]">
              Encrypted Supabase Auth
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}

function AuthUrlErrorNotice() {
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  if (!errorParam) return null;

  const message =
    errorParam === "auth_callback_error"
      ? "We could not complete sign-in with that provider. Please try again or use your email and password."
      : "Authentication did not complete. Please try again.";

  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-[var(--r-2)] border border-[color-mix(in_oklab,var(--danger)_35%,transparent)] bg-[color-mix(in_oklab,var(--danger)_8%,var(--bg-surface))] p-3.5 text-[length:var(--step--1)] text-[var(--danger)]"
    >
      <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
      <p className="leading-relaxed">{message}</p>
    </div>
  );
}

function getSafeNextPath(): string {
  if (typeof window === "undefined") return "/shelf";
  const raw = new URLSearchParams(window.location.search).get("next");
  if (raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\")) {
    return raw;
  }
  return "/shelf";
}

export function EditorialAuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const isRegister = mode === "register";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleAuth = async () => {
    setFormError(null);
    if (!configured) {
      setFormError(
        "Supabase authentication is not configured in this environment. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to continue."
      );
      return;
    }

    setOauthLoading(true);
    try {
      const supabase = createClient();
      const nextPath = getSafeNextPath();
      const callbackUrl =
        nextPath !== "/shelf"
          ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
          : `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
        },
      });
      if (error) {
        setFormError(error.message);
        setOauthLoading(false);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not connect to Google sign-in."
      );
      setOauthLoading(false);
    }
  };

  const handleEmailSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setEmailError(undefined);
    setPasswordError(undefined);

    const trimmedEmail = email.trim();
    let hasFieldError = false;

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError("Enter a valid email address.");
      hasFieldError = true;
    }

    if (!password) {
      setPasswordError("Enter your password.");
      hasFieldError = true;
    } else if (isRegister && password.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      hasFieldError = true;
    }

    if (hasFieldError) {
      return;
    }

    if (!configured) {
      setFormError(
        "Supabase authentication is not configured in this environment. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to continue."
      );
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();

      if (isRegister) {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (error) {
          setFormError(error.message);
          return;
        }

        if (data.session) {
          router.push(getSafeNextPath());
          router.refresh();
          return;
        }

        setConfirmationEmail(trimmedEmail);
        setPassword("");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) {
          setFormError(error.message);
          return;
        }

        router.push(getSafeNextPath());
        router.refresh();
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : isRegister
            ? "Could not create your account right now."
            : "Could not sign in right now."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card variant="surface" padding="lg" className="space-y-5">
      <Suspense fallback={null}>
        <AuthUrlErrorNotice />
      </Suspense>

      {!configured ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--r-2)] border border-[color-mix(in_oklab,var(--ochre)_38%,transparent)] bg-[color-mix(in_oklab,var(--ochre)_10%,var(--bg-surface))] p-3.5 text-[length:var(--step--1)] text-[var(--ochre)]"
        >
          <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            Supabase authentication is not configured. Set{" "}
            <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
            in your environment to enable sign-in.
          </p>
        </div>
      ) : null}

      {confirmationEmail ? (
        <div
          role="status"
          className="space-y-3 rounded-[var(--r-2)] border border-[color-mix(in_oklab,var(--accent-sage)_35%,transparent)] bg-[color-mix(in_oklab,var(--accent-sage)_10%,var(--bg-surface))] p-4 text-[var(--text-primary)]"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="size-5 shrink-0 mt-0.5 text-[var(--accent-sage)]"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-editorial text-[length:var(--step-1)] font-medium">
                Check your inbox to confirm
              </p>
              <p className="text-[length:var(--step--1)] leading-relaxed text-[var(--text-secondary)]">
                We sent a verification link to{" "}
                <strong className="font-medium text-[var(--text-primary)]">
                  {confirmationEmail}
                </strong>
                . Open that link to verify your address and enter your Reading Desk.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/login"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--r-2)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <span>Go to Sign In</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setConfirmationEmail(null)}
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline-offset-4 hover:underline cursor-pointer"
            >
              Use a different email
            </button>
          </div>
        </div>
      ) : (
        <>
          <Button
            type="button"
            variant="standard"
            size="lg"
            loading={oauthLoading}
            disabled={submitting || oauthLoading}
            onClick={() => void handleGoogleAuth()}
            icon={<GoogleMark />}
            className="w-full"
          >
            Continue with Google
          </Button>

          <div className="relative flex items-center gap-3" role="separator">
            <span className="h-px flex-1 bg-[var(--border-subtle)]" />
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
              or with email
            </span>
            <span className="h-px flex-1 bg-[var(--border-subtle)]" />
          </div>

          <form
            onSubmit={(event) => void handleEmailSubmit(event)}
            noValidate
            className="space-y-4"
          >
            <Input
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) setEmailError(undefined);
                if (formError) setFormError(null);
              }}
              error={emailError}
              placeholder="reader@example.com"
              leadingIcon={<Mail className="size-4" />}
              surface="surface"
              disabled={submitting || oauthLoading}
            />

            <Input
              label="Password"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete={isRegister ? "new-password" : "current-password"}
              required
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (passwordError) setPasswordError(undefined);
                if (formError) setFormError(null);
              }}
              hint={isRegister ? "Minimum 6 characters." : undefined}
              error={passwordError}
              placeholder={isRegister ? "Create a password" : "Enter your password"}
              leadingIcon={<Lock className="size-4" />}
              trailingElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="inline-flex size-8 items-center justify-center rounded-[var(--r-1)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary)]"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              }
              surface="surface"
              disabled={submitting || oauthLoading}
            />

            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[var(--r-2)] border border-[color-mix(in_oklab,var(--danger)_35%,transparent)] bg-[color-mix(in_oklab,var(--danger)_8%,var(--bg-surface))] p-3 text-[length:var(--step--1)] text-[var(--danger)]"
              >
                <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">{formError}</p>
              </div>
            ) : null}

            <Button
              type="submit"
              variant="strong"
              size="lg"
              loading={submitting}
              disabled={oauthLoading}
              icon={<ArrowRight className="size-4" />}
              className="w-full"
            >
              {isRegister ? "Create Account" : "Sign In"}
            </Button>
          </form>
        </>
      )}

      <p className="text-center text-[length:var(--step--1)] text-[var(--text-secondary)] pt-1">
        {isRegister ? "Already have an account?" : "New to PageTurn?"}{" "}
        <Link
          href={isRegister ? "/login" : "/register"}
          className="font-medium text-[var(--accent-primary)] hover:text-[var(--accent-hover)] underline-offset-4 hover:underline"
        >
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </Card>
  );
}
