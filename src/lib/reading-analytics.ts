export interface DailyReadingEntry {
  date: string;
  minutes: number;
  words: number;
}

export interface GoalComplianceSummary {
  activeDays: number;
  goalMetDays: number;
  compliancePct: number;
  bestDay: DailyReadingEntry | null;
  avgMinutesPerActiveDay: number;
}

export function computeGoalSummary(
  dailyStats: DailyReadingEntry[],
  dailyGoalMinutes: number
): GoalComplianceSummary {
  const safeGoal = Math.max(1, Number.isFinite(dailyGoalMinutes) ? dailyGoalMinutes : 60);
  if (!Array.isArray(dailyStats) || dailyStats.length === 0) {
    return {
      activeDays: 0,
      goalMetDays: 0,
      compliancePct: 0,
      bestDay: null,
      avgMinutesPerActiveDay: 0,
    };
  }

  let activeDays = 0;
  let goalMetDays = 0;
  let activeMinutesSum = 0;
  let bestDay: DailyReadingEntry | null = null;

  for (const entry of dailyStats) {
    if (entry.minutes > 0) {
      activeDays += 1;
      activeMinutesSum += entry.minutes;
      if (entry.minutes >= safeGoal) {
        goalMetDays += 1;
      }
      if (!bestDay || entry.minutes > bestDay.minutes) {
        bestDay = entry;
      }
    }
  }

  return {
    activeDays,
    goalMetDays,
    compliancePct: activeDays > 0 ? Math.round((goalMetDays / activeDays) * 100) : 0,
    bestDay,
    avgMinutesPerActiveDay: activeDays > 0 ? Math.round(activeMinutesSum / activeDays) : 0,
  };
}
