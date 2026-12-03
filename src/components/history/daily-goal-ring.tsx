"use client";

import { useId } from "react";

interface DailyGoalRingProps {
  currentMinutes: number;
  goalMinutes: number;
}

export function DailyGoalRing({ currentMinutes, goalMinutes }: DailyGoalRingProps) {
  const gradientId = useId();
  const size = 128;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const safeGoal = Math.max(1, goalMinutes || 60);
  const percentage = Math.min((currentMinutes / safeGoal) * 100, 100);
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="var(--pt-border)"
            strokeWidth={strokeWidth}
            fill="none"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={`url(#${gradientId})`}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            style={{
              strokeDasharray: circumference,
              strokeDashoffset,
              transition: "stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--pt-accent)" />
              <stop offset="100%" stopColor="var(--pt-ochre)" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-editorial text-3xl font-medium text-[var(--pt-ink)] tabular-nums">
            {currentMinutes}
          </span>
          <span className="text-[11px] font-mono text-[var(--pt-ink-subtle)] tabular-nums">
            / {goalMinutes} min
          </span>
        </div>
      </div>
    </div>
  );
}
