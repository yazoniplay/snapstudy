import { getActivityDays, localDate, STREAK_MILESTONES, type GamificationState } from "./gamification";

export type DayStatus = "done" | "frozen" | "today" | "missed" | "upcoming";
export type WeekDay = { date: string; status: DayStatus };

function shift(date: string, days: number) {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() + days);
  return localDate(d);
}

/** The seven days of the current week, Monday first, each with what happened on it. */
export function weekStrip(activeDays: string[], frozenDays: string[], today = localDate()): WeekDay[] {
  const active = new Set(activeDays);
  const frozen = new Set(frozenDays);
  const mondayOffset = (new Date(today + "T12:00:00").getDay() + 6) % 7;
  const monday = shift(today, -mondayOffset);
  return Array.from({ length: 7 }, (_, index) => {
    const date = shift(monday, index);
    let status: DayStatus;
    if (active.has(date)) status = "done";
    else if (frozen.has(date)) status = "frozen";
    else if (date === today) status = "today";
    else if (date < today) status = "missed";
    else status = "upcoming";
    return { date, status };
  });
}

export type NextMilestone = { days: number; title: string; remaining: number; progress: number };

/** The next streak milestone to aim for and how far along the way the student is. Null once all are reached. */
export function nextMilestone(current: number): NextMilestone | null {
  const next = STREAK_MILESTONES.find(milestone => milestone.days > current);
  if (!next) return null;
  const previous = [...STREAK_MILESTONES].reverse().find(milestone => milestone.days <= current)?.days ?? 0;
  return { days: next.days, title: next.title, remaining: next.days - current, progress: (current - previous) / (next.days - previous) };
}

/** Milliseconds left of the local day. */
export function msUntilMidnight(now = new Date()) {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime() - now.getTime();
}

export function timeLeftLabel(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${String(minutes % 60).padStart(2, "0")}m` : `${minutes}m`;
}

/** 0 = no streak, then four warmer tiers as the streak grows. */
export function flameTier(days: number): 0 | 1 | 2 | 3 | 4 {
  if (days >= 30) return 4;
  if (days >= 7) return 3;
  if (days >= 3) return 2;
  return days >= 1 ? 1 : 0;
}

/** A freeze can protect yesterday only when today is done, yesterday was missed and the day before was active. */
export function canUseFreeze(state: GamificationState, today = localDate()) {
  const active = new Set(getActivityDays(state));
  return state.streakFreezes > 0 && active.has(today) && !active.has(shift(today, -1)) && active.has(shift(today, -2));
}
