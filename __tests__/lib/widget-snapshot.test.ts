jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { EMPTY_GAMIFICATION } from "../../lib/gamification";
import { snapshotFromState, widgetView } from "../../lib/widget-snapshot";

const studied = (...dates: string[]) => ({
  ...EMPTY_GAMIFICATION,
  events: dates.map(date => ({ id: "card:" + date, xp: 5, kind: "card" as const, title: "Card", date })),
});

describe("streak widget", () => {
  const snapshot = snapshotFromState(studied("2026-12-28", "2026-12-29", "2026-12-30", "2026-12-20"), "en");

  it("remembers the run ending at the last studied day", () => {
    expect(snapshot).toEqual({ lastDay: "2026-12-30", streak: 3, freezes: 0, language: "en" });
  });

  it("is lit on a studied day, asks for study the next, and resets after a missed one", () => {
    expect(widgetView(snapshot, "2026-12-30")).toMatchObject({ count: 3, lit: true, line: "Done for today", mascot: "cheer" });
    expect(widgetView(snapshot, "2026-12-31")).toMatchObject({ count: 3, lit: false, line: "Study today to keep it" });
    expect(widgetView(snapshot, "2027-01-01")).toMatchObject({ count: 0, lit: false, line: "Start a streak today", mascot: "sleep" });
  });

  it("keeps the streak while freezes cover the gap", () => {
    expect(widgetView({ ...snapshot, freezes: 1 }, "2027-01-01").count).toBe(3);
    expect(widgetView({ ...snapshot, freezes: 1 }, "2027-01-02").count).toBe(0);
  });

  it("has something to show before anyone has studied, in the app language", () => {
    expect(widgetView(null).count).toBe(0);
    expect(widgetView(snapshotFromState(EMPTY_GAMIFICATION, "sv")).line).toBe("Starta en streak idag");
  });
});
