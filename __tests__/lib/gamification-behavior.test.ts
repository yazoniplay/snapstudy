jest.mock("../../lib/cloud-study-data", () => ({
  loadStudyData: jest.fn(),
  saveStudyData: jest.fn(),
}));

import {
  ACHIEVEMENTS,
  EMPTY_GAMIFICATION,
  autoFreeze,
  awardXP,
  getDailyQuestProgress,
  getStreak,
  getWeeklyQuestProgress,
  loadGamification,
  localDate,
  subscribeXPRewards,
  subscribeStreakMilestones,
  STREAK_MILESTONES,
  type GamificationState,
} from "../../lib/gamification";
import { loadStudyData, saveStudyData } from "../../lib/cloud-study-data";

const loadMock = jest.mocked(loadStudyData);
const saveMock = jest.mocked(saveStudyData);

function dateOffset(offset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return localDate(date);
}

function stateWith(events: GamificationState["events"] = []): GamificationState {
  return {
    ...EMPTY_GAMIFICATION,
    events,
    achievements: ACHIEVEMENTS.map((achievement) => achievement.id),
  };
}

describe("gamification progress and persistence", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    saveMock.mockResolvedValue(undefined);
  });

  test("calculates a current streak across consecutive activity days", () => {
    const state = stateWith([
      { id: "today", xp: 5, kind: "card", title: "Card", date: dateOffset(0) },
      { id: "yesterday", xp: 5, kind: "quiz", title: "Quiz", date: dateOffset(-1) },
    ]);

    expect(getStreak(state)).toMatchObject({
      current: 2,
      best: 2,
      activeToday: true,
    });
  });

  test("includes a streak freeze date in streak continuity", () => {
    const state = {
      ...stateWith([
        { id: "today", xp: 5, kind: "card" as const, title: "Card", date: dateOffset(0) },
        { id: "two-days-ago", xp: 5, kind: "card" as const, title: "Card", date: dateOffset(-2) },
      ]),
      streakFreezeDates: [dateOffset(-1)],
    };

    expect(getStreak(state).current).toBe(3);
  });

  test("calculates daily quest progress from today's events", () => {
    const today = dateOffset(0);
    const state = stateWith([
      ...Array.from({ length: 10 }, (_, index) => ({
        id: "card-" + index,
        xp: 5,
        kind: "card" as const,
        title: "Card",
        date: today,
      })),
      { id: "quiz", xp: 10, kind: "quiz", title: "Quiz", date: today },
    ]);

    const quests = getDailyQuestProgress(state);
    expect(quests.find((quest) => quest.id === "cards")).toMatchObject({
      progress: 10,
      completed: true,
    });
    expect(quests.find((quest) => quest.id === "quiz")).toMatchObject({
      progress: 1,
      completed: true,
    });
  });

  test("calculates weekly quest progress without exceeding goals", () => {
    const state = stateWith([
      ...Array.from({ length: 55 }, (_, index) => ({
        id: "weekly-card-" + index,
        xp: 5,
        kind: "card" as const,
        title: "Card",
        date: dateOffset(0),
      })),
    ]);

    expect(getWeeklyQuestProgress(state).find((quest) => quest.id === "weekly-cards"))
      .toMatchObject({ progress: 50, goal: 50, completed: true });
  });

  test("normalizes malformed persisted fields to safe defaults", async () => {
    loadMock.mockResolvedValue({
      totalXp: 50,
      stats: { cardsReviewed: 3 },
      events: "not-an-array",
      achievements: null,
      streakFreezeDates: null,
    } as unknown as GamificationState);

    const state = await loadGamification();

    expect(state.stats.cardsReviewed).toBe(3);
    expect(state.stats.quizzesCompleted).toBe(0);
    expect(state.events).toEqual([]);
    expect(state.achievements).toEqual([]);
    expect(state.streakFreezeDates).toEqual([]);
  });

  test("does not award the same XP event twice", async () => {
    const state = stateWith([
      { id: "already-awarded", xp: 20, kind: "card", title: "Existing", date: dateOffset(0) },
    ]);
    loadMock.mockResolvedValue(state);

    const result = await awardXP("already-awarded", 20, "card", "Duplicate");

    expect(result).toMatchObject(state);
    expect(saveMock).not.toHaveBeenCalled();
  });

  test("persists XP and stat changes for a new event", async () => {
    const state = stateWith();
    loadMock.mockResolvedValue(state);

    const result = await awardXP("new-card", 15, "card", "Reviewed card", {
      cardsReviewed: 1,
    });

    expect(result.totalXp).toBe(15);
    expect(result.stats.cardsReviewed).toBe(1);
    expect(result.events[0]).toMatchObject({
      id: "new-card",
      xp: 15,
      kind: "card",
    });
    expect(saveMock).toHaveBeenCalledWith("gamification:v1", result);
  });

  test("unlocks the first-card achievement and includes its XP reward", async () => {
    const state = {
      ...stateWith(),
      achievements: [],
    };
    loadMock.mockResolvedValue(state);

    const result = await awardXP("first-card-event", 5, "card", "First card", {
      cardsReviewed: 1,
    });

    expect(result.achievements).toContain("first-card");
    expect(result.totalXp).toBe(30);
    expect(result.events).toContainEqual(expect.objectContaining({
      id: "achievement:first-card",
      xp: 25,
      kind: "achievement",
    }));
  });

  test("publishes the first-day streak milestone only once per active day", async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeStreakMilestones(listener);
    loadMock
      .mockResolvedValueOnce(stateWith())
      .mockResolvedValueOnce(stateWith([
        { id: "first-day-card", xp: 5, kind: "card", title: "Reviewed a card", date: dateOffset(0) },
      ]));

    await awardXP("first-day-card", 5, "card", "Reviewed a card");
    await awardXP("first-day-quiz", 5, "quiz", "Finished a quiz");

    unsubscribe();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(STREAK_MILESTONES[0]);
  });

  test("publishes the exact milestone when a new activity day extends a streak", async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeStreakMilestones(listener);
    loadMock.mockResolvedValue(stateWith([
      { id: "yesterday", xp: 5, kind: "card", title: "Card", date: dateOffset(-1) },
    ]));

    await awardXP("second-day-card", 5, "card", "Reviewed a card");

    unsubscribe();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(STREAK_MILESTONES[1]);
  });

  test("does not publish a milestone when a streak day is already active", async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeStreakMilestones(listener);
    loadMock.mockResolvedValue(stateWith([
      { id: "today-existing", xp: 5, kind: "card", title: "Card", date: dateOffset(0) },
      { id: "yesterday", xp: 5, kind: "card", title: "Card", date: dateOffset(-1) },
    ]));

    await awardXP("same-day-quiz", 5, "quiz", "Finished a quiz");

    unsubscribe();
    expect(listener).not.toHaveBeenCalled();
  });

  test("publishes XP reward notices and stops after unsubscribe", async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeXPRewards(listener);
    loadMock.mockResolvedValue(stateWith());

    await awardXP("notice-one", 15, "speed", "Practice");
    unsubscribe();
    await awardXP("notice-two", 10, "speed", "Practice");

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({
      xp: 15,
      title: "Practice",
      leveledUp: false,
    }));
  });

  const studied = (...offsets: number[]) => stateWith(offsets.map(n => ({ id: "card:" + n, xp: 5, kind: "card" as const, title: "Card", date: dateOffset(n) })));

  test("covers a missed day without the student doing anything", () => {
    const result = autoFreeze({ ...studied(-2), streakFreezes: 1 });
    expect(result.streakFreezes).toBe(0);
    expect(result.streakFreezeDates).toEqual([dateOffset(-1)]);
  });

  test("keeps the freezes when the gap is too long to save", () => {
    const state = { ...studied(-4), streakFreezes: 2 };
    expect(autoFreeze(state)).toBe(state);
  });

  test("does not spend a freeze twice or when nothing was missed", () => {
    const once = autoFreeze({ ...studied(-2), streakFreezes: 2 });
    expect(autoFreeze(once)).toBe(once);
    const current = { ...studied(-1), streakFreezes: 1 };
    expect(autoFreeze(current)).toBe(current);
  });

});
