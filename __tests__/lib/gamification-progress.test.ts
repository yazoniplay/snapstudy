jest.mock("../../lib/cloud-study-data", () => ({
  loadStudyData: jest.fn(),
  saveStudyData: jest.fn(),
}));

import {
  EMPTY_GAMIFICATION,
  applyStreakFreeze,
  awardXP,
  getDailyQuestProgress,
  getStreak,
  getWeeklyQuestProgress,
  localDate,
  subscribeXPRewards,
  type GamificationState,
} from "../../lib/gamification";
import { loadStudyData, saveStudyData } from "../../lib/cloud-study-data";

const loadMock = jest.mocked(loadStudyData);
const saveMock = jest.mocked(saveStudyData);

function stateWithEvents(events: GamificationState["events"]): GamificationState {
  return { ...EMPTY_GAMIFICATION, events };
}

describe("gamification progress and persistence", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    loadMock.mockResolvedValue(EMPTY_GAMIFICATION);
    saveMock.mockResolvedValue(undefined);
  });

  test("normalizes incomplete persisted state when loading", async () => {
    loadMock.mockResolvedValue({
      totalXp: 45,
      events: null,
      stats: { cardsReviewed: 3 },
      achievements: null,
    } as unknown as GamificationState);

    const result = await (await import("../../lib/gamification")).loadGamification();

    expect(result.totalXp).toBe(45);
    expect(result.events).toEqual([]);
    expect(result.achievements).toEqual([]);
    expect(result.stats.cardsReviewed).toBe(3);
    expect(result.stats.quizzesCompleted).toBe(0);
  });

  test("calculates current and best streaks using activity dates", () => {
    const today = localDate();
    const yesterday = new Date(today + "T12:00:00");
    yesterday.setDate(yesterday.getDate() - 1);
    const twoDaysAgo = new Date(today + "T12:00:00");
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    const date = (value: Date) => localDate(value);
    const state = stateWithEvents([
      { id: "today", xp: 5, kind: "card", title: "Card", date: today },
      { id: "yesterday", xp: 5, kind: "quiz", title: "Quiz", date: date(yesterday) },
      { id: "two-days", xp: 5, kind: "focus", title: "Focus", date: date(twoDaysAgo) },
    ]);

    expect(getStreak(state)).toMatchObject({ current: 3, best: 3, activeToday: true });
  });

  test("returns capped daily quest progress and completion flags", () => {
    const today = localDate();
    const state = stateWithEvents(Array.from({ length: 12 }, (_, index) => ({
      id: "card-" + index,
      xp: 5,
      kind: "card" as const,
      title: "Card",
      date: today,
    })));

    expect(getDailyQuestProgress(state).find(quest => quest.id === "cards"))
      .toMatchObject({ progress: 10, goal: 10, completed: true });
  });

  test("calculates weekly quest progress without exceeding goals", () => {
    const today = new Date(localDate() + "T12:00:00");
    today.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    const monday = localDate(today);
    const state = stateWithEvents(Array.from({ length: 55 }, (_, index) => ({
      id: "weekly-card-" + index,
      xp: 5,
      kind: "card" as const,
      title: "Card",
      date: monday,
    })));

    expect(getWeeklyQuestProgress(state).find(quest => quest.id === "weekly-cards"))
      .toMatchObject({ progress: 50, goal: 50, completed: true });
  });

  test("awards XP once per event ID and persists the result", async () => {
    const first = await awardXP("test-event", 12, "speed", "Practice");
    const duplicate = await awardXP("test-event", 12, "speed", "Practice");

    expect(first.totalXp).toBe(12);
    expect(duplicate.totalXp).toBe(12);
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledWith("gamification:v1", expect.objectContaining({
      totalXp: 12,
      events: [expect.objectContaining({ id: "test-event", xp: 12 })],
    }));
  });

  test("publishes reward notices and supports unsubscribe", async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeXPRewards(listener);

    await awardXP("reward-event", 15, "speed", "Practice");
    unsubscribe();
    await awardXP("later-event", 10, "speed", "Practice");

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({
      xp: 15,
      title: "Practice",
      leveledUp: false,
    }));
  });

  test("does not consume a streak freeze when no freeze is available", async () => {
    const result = await applyStreakFreeze();

    expect(result.used).toBe(false);
    expect(result.message).toMatch(/don't have a streak freeze/i);
    expect(saveMock).not.toHaveBeenCalled();
  });
});
