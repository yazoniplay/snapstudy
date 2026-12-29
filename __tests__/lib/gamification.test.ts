jest.mock("../../lib/cloud-study-data", () => ({
  loadStudyData: jest.fn(),
  saveStudyData: jest.fn(),
}));

import {
  EMPTY_GAMIFICATION,
  localDate,
  getActivityDays,
  getLevel,
  getRank,
} from "../../lib/gamification";

describe("gamification calculations", () => {
  test("starts at level one with no XP", () => {
    expect(getLevel(0)).toMatchObject({
      level: 1,
      floorXp: 0,
      nextXp: 100,
      progressXp: 0,
      neededXp: 100,
      progress: 0,
    });
  });

  test("advances at the exact XP threshold", () => {
    expect(getLevel(100)).toMatchObject({
      level: 2,
      floorXp: 100,
      nextXp: 400,
      progressXp: 0,
      neededXp: 300,
      progress: 0,
    });
  });

  test("clamps negative XP to zero", () => {
    expect(getLevel(-50).level).toBe(1);
    expect(getLevel(-50).progress).toBe(0);
  });

  test("returns the expected rank at level five", () => {
    expect(getRank(5)).toEqual({
      title: "Apprentice",
      next: "Rising Scholar",
      icon: "📖",
    });
  });


  test("formats the device-local calendar fields for the study date", () => {
    const date = new Date(0);
    const year = jest.spyOn(date, "getFullYear").mockReturnValue(2026);
    const month = jest.spyOn(date, "getMonth").mockReturnValue(11);
    const day = jest.spyOn(date, "getDate").mockReturnValue(30);

    expect(localDate(date)).toBe("2026-12-30");
    expect(year).toHaveBeenCalled();
    expect(month).toHaveBeenCalled();
    expect(day).toHaveBeenCalled();
  });

  test("activity days exclude achievements and quest bonuses", () => {
    const state = {
      ...EMPTY_GAMIFICATION,
      events: [
        { id: "card-1", xp: 5, kind: "card" as const, title: "Card", date: "2026-12-02" },
        { id: "achievement:first", xp: 25, kind: "achievement" as const, title: "Achievement", date: "2026-12-01" },
        { id: "quest:2026-12-02:cards", xp: 30, kind: "achievement" as const, title: "Quest", date: "2026-12-02" },
        { id: "quiz-1", xp: 10, kind: "quiz" as const, title: "Quiz", date: "2026-12-01" },
      ],
    };

    expect(getActivityDays(state)).toEqual(["2026-12-01", "2026-12-02"]);
  });
});
