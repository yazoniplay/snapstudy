jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
const mockSchedule = jest.fn(async (_request: unknown) => "id");
const mockCancel = jest.fn(async (_id: string) => {});
let mockGranted = true;
jest.mock("expo-notifications", () => ({
  getPermissionsAsync: async () => ({ granted: mockGranted }),
  requestPermissionsAsync: async () => ({ granted: mockGranted }),
  getAllScheduledNotificationsAsync: async () => [{ identifier: "streak-reminder-old" }, { identifier: "something-else" }],
  cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
  scheduleNotificationAsync: (request: unknown) => mockSchedule(request),
  setNotificationChannelAsync: async () => {},
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: "date" },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { localDate, type GamificationState } from "../../lib/gamification";
import { planReminders, setRemindersOn, syncReminders } from "../../lib/reminders";

const morning = () => { const d = new Date(); d.setHours(9, 0, 0, 0); return d; };
const studied = (...daysAgo: number[]): GamificationState => ({
  totalXp: 0, achievements: [], coins: 0, buddies: [], streakFreezes: 0, streakFreezeDates: [], stats: {} as GamificationState["stats"],
  events: daysAgo.map(n => { const d = new Date(); d.setDate(d.getDate() - n); return { id: "c" + n, xp: 5, kind: "card", title: "Card", date: localDate(d) }; }),
});

describe("planReminders", () => {
  it("warns tonight about a streak that is not yet safe", () => {
    const plan = planReminders(studied(1, 2), morning());
    expect(plan).toHaveLength(7);
    expect(plan[0].date.getDate()).toBe(new Date().getDate());
    expect(plan[0].title).toBe("Keep your 2-day streak");
    expect(plan[1].title).toBe("Time to study");
  });

  it("skips tonight once today is done", () => {
    const plan = planReminders(studied(0, 1), morning());
    expect(plan).toHaveLength(6);
    expect(plan[0].date.getDate()).not.toBe(new Date().getDate());
    expect(plan[0].title).toBe("Keep your 2-day streak");
  });

  it("never schedules in the past", () => {
    const late = new Date(); late.setHours(22, 0, 0, 0);
    expect(planReminders(studied(), late).every(item => item.date > late)).toBe(true);
  });
});

describe("syncReminders", () => {
  beforeEach(async () => { jest.clearAllMocks(); mockGranted = true; await AsyncStorage.clear(); });

  it("schedules nothing until the student turns reminders on", async () => {
    await syncReminders();
    expect(mockSchedule).not.toHaveBeenCalled();
    expect(mockCancel).toHaveBeenCalledWith("streak-reminder-old");
    expect(mockCancel).not.toHaveBeenCalledWith("something-else");
  });

  it("schedules after being turned on", async () => {
    expect(await setRemindersOn(true)).toBe(true);
    expect(mockSchedule.mock.calls.length).toBeGreaterThanOrEqual(6);
  });

  it("stays off when permission is refused", async () => {
    mockGranted = false;
    expect(await setRemindersOn(true)).toBe(false);
    expect(mockSchedule).not.toHaveBeenCalled();
  });
});
