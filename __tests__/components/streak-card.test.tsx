import React from "react";
import { render, screen } from "@testing-library/react-native";
import StreakCard from "../../components/StreakCard";
import { localDate, type GamificationState } from "../../lib/gamification";
import { LanguageProvider } from "../../lib/language";

jest.mock("@expo/vector-icons/Ionicons", () => () => null);
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return localDate(d); };
const make = (studied: number[], freezes = 0): GamificationState => ({
  totalXp: 0,
  events: studied.map(n => ({ id: "card:" + n, xp: 5, kind: "card", title: "Flashcard reviewed", date: daysAgo(n) })),
  stats: {} as GamificationState["stats"],
  achievements: [],
  streakFreezes: freezes,
  streakFreezeDates: [],
});
const wrap = (state: GamificationState) => render(<LanguageProvider><StreakCard state={state} /></LanguageProvider>);

describe("StreakCard", () => {
  it("invites a new student to start", () => {
    wrap(make([]));
    expect(screen.getByText("Start a streak today")).toBeTruthy();
  });

  it("shows the streak and the study nudge when today is not done", () => {
    wrap(make([1, 2, 3]));
    expect(screen.getByLabelText("Study streak, 3 days")).toBeTruthy();
    expect(screen.getByText("Study today to keep your 3-day streak")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start studying" })).toBeTruthy();
  });

  it("confirms the streak is safe once today is done", () => {
    wrap(make([0, 1, 2]));
    expect(screen.getByText("Streak safe for today")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Start studying" })).toBeNull();
  });

  it("offers a freeze only when yesterday was missed after studying today", () => {
    wrap(make([0, 2, 3], 1));
    expect(screen.getByRole("button", { name: "Protect yesterday with a streak freeze" })).toBeTruthy();
  });

  it("hides the freeze action when there is nothing to protect", () => {
    wrap(make([0, 1], 1));
    expect(screen.queryByRole("button", { name: "Protect yesterday with a streak freeze" })).toBeNull();
  });
});
