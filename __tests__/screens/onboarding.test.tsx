import React from "react";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import Onboarding from "../../app/onboarding";

const mockUpdate = jest.fn((_values: unknown) => ({ eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: { id: "u1" }, error: null }) }) }) }));
const mockUpdateUser = jest.fn(async (_values: unknown) => ({ error: null }));
const mockReplace = jest.fn();

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("expo-router", () => ({ router: { replace: (path: string) => mockReplace(path), push: jest.fn() } }));
jest.mock("@expo/vector-icons/Ionicons", () => () => null);
jest.mock("../../lib/sounds", () => ({ playSound: jest.fn() }));
jest.mock("../../lib/language", () => ({ useLanguage: () => ({ language: "en" }) }));
jest.mock("../../components/LocalizedText", () => ({ LocalizedText: require("react-native").Text }));
jest.mock("../../components/StreakFlame", () => () => null);
jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "u1", user_metadata: {} } }, error: null }), updateUser: (values: unknown) => mockUpdateUser(values), signOut: async () => ({}) },
    from: () => ({ update: (values: unknown) => mockUpdate(values) }),
  },
}));

describe("onboarding", () => {
  it("needs a subject, lets the student try a card and saves their choices", async () => {
    const screen = render(<Onboarding />);
    await act(async () => {});
    fireEvent.press(screen.getByText("Pick a subject to continue"));
    expect(screen.getByText("What are you studying?")).toBeTruthy();

    fireEvent.press(screen.getByText("History"));
    fireEvent.press(screen.getByText("Continue"));
    fireEvent.press(screen.getByLabelText(/In which year did the Berlin Wall fall\?/));
    fireEvent.press(screen.getByText("I knew it"));
    expect(screen.getByText(/recall first, then check/)).toBeTruthy();

    fireEvent.press(screen.getByText("Continue"));
    fireEvent.press(screen.getByText("Serious"));
    expect(screen.getByText("210 minutes a week")).toBeTruthy();
    fireEvent.press(screen.getByText("Continue"));
    fireEvent.press(screen.getByText("Continue"));

    expect(screen.getByText("30 minutes a day")).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText("Start studying")); });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
    expect(mockUpdateUser).toHaveBeenCalledWith({ data: expect.objectContaining({ subjects: ["History"], study_goal_minutes: 30, onboarding_completed: true, birth_year: null }) });
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ leaderboard_opt_in: false }));
  });
});
