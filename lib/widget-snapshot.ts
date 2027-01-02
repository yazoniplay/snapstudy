import { tr, type AppLanguage } from "./i18n/translate";
/** What the widget needs to work out today's streak on its own, without the app running. */
export type WidgetSnapshot = { lastDay: string | null; streak: number; freezes: number; language: string };
export type WidgetView = { count: number; lit: boolean; label: string; line: string; mascot: "cheer" | "surprised" | "sleep" };

type WidgetGamificationState = {
  events: Array<{ id: string; xp: number; kind: string; date: string }>;
  streakFreezes: number;
  streakFreezeDates?: string[];
};

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function activityDays(state: WidgetGamificationState) {
  return new Set([
    ...state.events
      .filter(event => event.xp > 0 && event.kind !== "achievement" && !event.id.startsWith("quest:"))
      .map(event => event.date),
    ...(state.streakFreezeDates ?? []),
  ]);
}

const dayNumber = (date: string) => Math.round(Date.parse(date + "T00:00:00Z") / 864e5);

export function snapshotFromState(state: WidgetGamificationState, language: string): WidgetSnapshot {
  const numbers = [...activityDays(state)]
    .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(dayNumber(date)))
    .map(dayNumber)
    .sort((a, b) => b - a);
  let streak = 0;
  while (streak < numbers.length && numbers[0] - numbers[streak] === streak) streak++;
  const lastDay = numbers.length ? new Date(numbers[0] * 864e5).toISOString().slice(0, 10) : null;
  return { lastDay, streak, freezes: state.streakFreezes, language };
}


/** Worked out when the widget is drawn, so it stays right after midnight. */
export function widgetView(snapshot: WidgetSnapshot | null, today = localDate()): WidgetView {
  const language = (snapshot?.language || "en") as AppLanguage;
  const copy = {
    label: tr("day streak", undefined, language),
    done: tr("Done for today", undefined, language),
    risk: tr("Study today to keep it", undefined, language),
    start: tr("Start a streak today", undefined, language),
  };
  const gap = snapshot?.lastDay ? dayNumber(today) - dayNumber(snapshot.lastDay) : Infinity;
  // Freezes cover missed days the next time the app opens, so the streak is still alive.
  const alive = gap <= 1 || gap - 1 <= (snapshot?.freezes ?? 0);
  const count = snapshot && alive ? snapshot.streak : 0;
  const lit = gap <= 0;
  return { count, lit, label: copy.label, line: lit ? copy.done : count > 0 ? copy.risk : copy.start, mascot: lit ? "cheer" : count > 0 ? "surprised" : "sleep" };
}
