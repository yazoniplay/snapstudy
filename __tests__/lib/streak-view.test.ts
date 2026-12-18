jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { canUseFreeze, flameTier, msUntilMidnight, nextMilestone, timeLeftLabel, weekStrip } from "../../lib/streak-view";
import { EMPTY_GAMIFICATION, type GamificationState } from "../../lib/gamification";

// 2026-12-16 is a Wednesday.
const TODAY = "2026-12-16";
const stateWith = (dates: string[], extra: Partial<GamificationState> = {}): GamificationState => ({
  ...EMPTY_GAMIFICATION,
  events: dates.map((date, i) => ({ id: "e" + i, xp: 10, kind: "card" as const, title: "Review", date })),
  ...extra,
});

describe("weekStrip", () => {
  it("runs Monday to Sunday and labels each day", () => {
    const week = weekStrip(["2026-12-14", "2026-12-16"], ["2026-12-15"], TODAY);
    expect(week.map(day => day.date)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    expect(week.map(day => day.status)).toEqual(["done", "frozen", "done", "upcoming", "upcoming", "upcoming", "upcoming"]);
  });

  it("marks today as pending until something is done, and earlier gaps as missed", () => {
    const week = weekStrip(["2026-12-14"], [], TODAY);
    expect(week[1].status).toBe("missed");
    expect(week[2].status).toBe("today");
  });

  it("starts the week on Monday when today is Sunday", () => {
    expect(weekStrip([], [], "2026-12-20")[0].date).toBe("2026-12-14");
  });
});

describe("nextMilestone", () => {
  it("points at the next milestone with remaining days and progress", () => {
    expect(nextMilestone(0)).toMatchObject({ days: 1, remaining: 1, progress: 0 });
    expect(nextMilestone(5)).toMatchObject({ days: 7, title: "Unstoppable", remaining: 2 });
    expect(nextMilestone(5)!.progress).toBeCloseTo((5 - 3) / (7 - 3));
  });

  it("is null once every milestone is reached", () => {
    expect(nextMilestone(365)).toBeNull();
  });
});

describe("time left", () => {
  it("measures the time to local midnight", () => {
    expect(msUntilMidnight(new Date(2026, 11, 16, 22, 30, 0))).toBe(90 * 60 * 1000);
  });

  it("formats hours and minutes, never showing zero", () => {
    expect(timeLeftLabel(90 * 60 * 1000)).toBe("1h 30m");
    expect(timeLeftLabel(5 * 60 * 60 * 1000 + 5 * 60 * 1000)).toBe("5h 05m");
    expect(timeLeftLabel(20 * 1000)).toBe("1m");
  });
});

describe("flameTier", () => {
  it("warms up with the streak", () => {
    expect([0, 1, 2, 3, 6, 7, 29, 30].map(flameTier)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });
});

describe("canUseFreeze", () => {
  it("needs a freeze, a done today, a missed yesterday and an active day before", () => {
    const state = stateWith(["2026-12-14", "2026-12-16"], { streakFreezes: 1 });
    expect(canUseFreeze(state, TODAY)).toBe(true);
    expect(canUseFreeze({ ...state, streakFreezes: 0 }, TODAY)).toBe(false);
    expect(canUseFreeze(stateWith(["2026-12-15", "2026-12-16"], { streakFreezes: 1 }), TODAY)).toBe(false);
    expect(canUseFreeze(stateWith(["2026-12-14"], { streakFreezes: 1 }), TODAY)).toBe(false);
  });
});
