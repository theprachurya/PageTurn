import { cn } from "@/lib/utils";

export interface HairlineProps {
  orientation?: "horizontal" | "vertical";
  strong?: boolean;
  decorative?: boolean;
  className?: string;
}

export function Hairline({
  orientation = "horizontal",
  strong = false,
  decorative = false,
  className,
}: HairlineProps) {
  const lineColor = strong ? "border-[var(--hairline-strong)]" : "border-[var(--hairline)]";

  if (orientation === "vertical") {
    return (
      <div
        role={decorative ? undefined : "separator"}
        aria-orientation={decorative ? undefined : "vertical"}
        aria-hidden={decorative ? "true" : undefined}
        className={cn(
          "w-px self-stretch shrink-0",
          strong ? "bg-[var(--hairline-strong)]" : "bg-[var(--hairline)]",
          "forced-colors:bg-[ButtonBorder]",
          className
        )}
      />
    );
  }

  return (
    <hr
      aria-hidden={decorative ? "true" : undefined}
      className={cn(
        "w-full border-0 border-t",
        lineColor,
        "forced-colors:border-t-[ButtonBorder]",
        className
      )}
    />
  );
}

export interface RuleProps {
  label?: string;
  align?: "center" | "start";
  strong?: boolean;
  className?: string;
}

export function Rule({
  label,
  align = "center",
  strong = false,
  className,
}: RuleProps) {
  if (!label) {
    return <Hairline strong={strong} className={className} />;
  }

  const lineBg = strong ? "bg-[var(--hairline-strong)]" : "bg-[var(--hairline)]";

  return (
    <div className={cn("flex items-center gap-3 w-full", className)}>
      {align === "center" && (
        <span aria-hidden="true" className={cn("h-px flex-1", lineBg)} />
      )}
      <span className="pt-small-caps text-[var(--step--1)] text-[var(--ink-3)] shrink-0">
        {label}
      </span>
      <span aria-hidden="true" className={cn("h-px flex-1", lineBg)} />
    </div>
  );
}
