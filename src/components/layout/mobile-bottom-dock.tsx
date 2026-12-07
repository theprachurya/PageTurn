"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Library, Timer, User, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileNavItem {
  href: string;
  label: string;
  icon: typeof Home;
  matchPrefixes: readonly string[];
}

const MOBILE_NAV_ITEMS: readonly MobileNavItem[] = [
  { href: "/shelf", label: "Home", icon: Home, matchPrefixes: ["/shelf", "/home"] },
  { href: "/library", label: "Vault", icon: Library, matchPrefixes: ["/library"] },
  { href: "/studio", label: "Studio", icon: Timer, matchPrefixes: ["/studio"] },
  { href: "/clubs", label: "Clubs", icon: Users, matchPrefixes: ["/clubs"] },
  { href: "/profile", label: "Profile", icon: User, matchPrefixes: ["/profile"] },
];

export function MobileBottomDock() {
  const pathname = usePathname();
  const [scrollHideState, setScrollHideState] = useState<{
    hidden: boolean;
    pathname: string | null;
  }>({
    hidden: false,
    pathname: pathname ?? null,
  });

  const isHidden =
    scrollHideState.pathname === (pathname ?? null) ? scrollHideState.hidden : false;

  useEffect(() => {
    if (typeof window === "undefined") return;

    let lastY = window.scrollY;
    const currentPath = pathname ?? null;

    const handleScroll = () => {
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const y = Math.max(0, Math.min(window.scrollY, maxY));

      if (y <= 48) {
        lastY = y;
        setScrollHideState({ hidden: false, pathname: currentPath });
        return;
      }

      if (Math.abs(y - lastY) < 4) return;
      setScrollHideState({ hidden: y > lastY && y > 72, pathname: currentPath });
      lastY = y;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [pathname]);

  return (
    <nav
      aria-label="Mobile navigation"
      className={cn(
        "pt-mobile-dock lg:hidden fixed bottom-0 inset-x-0 z-40",
        "border-t border-[var(--border-subtle)] bg-[color-mix(in_oklab,var(--bg-surface)_95%,transparent)] backdrop-blur-md",
        "[@media(prefers-reduced-transparency:reduce)]:bg-[var(--bg-surface)]",
        "px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))]",
        "shadow-[0_-10px_28px_-18px_var(--shadow-color)]",
        "sm:bottom-3 sm:inset-x-4 sm:mx-auto sm:max-w-lg sm:rounded-[var(--r-3)] sm:border sm:shadow-[0_14px_32px_-16px_var(--shadow-color)]",
        "motion-reduce:transition-none forced-colors:bg-[Canvas] forced-colors:border-[ButtonBorder]",
        isHidden && "is-hidden"
      )}
    >
      <div className="mx-auto flex max-w-lg items-center justify-between gap-1">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.matchPrefixes.some(
            (prefix) => pathname === prefix || pathname?.startsWith(`${prefix}/`)
          );

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative flex flex-1 min-w-0 min-h-11 flex-col items-center justify-center gap-1 rounded-[var(--r-2)] px-1 py-1.5 select-none",
                "transition-colors duration-[var(--dur-1)] motion-reduce:transition-none",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]",
                isActive
                  ? "bg-[var(--accent-soft)] text-[var(--accent-primary)] font-semibold forced-colors:border forced-colors:border-[Highlight] forced-colors:text-[Highlight]"
                  : "text-[var(--text-secondary)] font-medium hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              )}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 left-1/2 -translate-x-1/2 h-0.5 w-6 rounded-full bg-[var(--accent-primary)] forced-colors:bg-[Highlight]"
                />
              )}
              <Icon
                className="size-[18px] shrink-0"
                strokeWidth={isActive ? 2.25 : 1.75}
                aria-hidden="true"
              />
              <span className="max-w-full truncate text-[11px] leading-none">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
