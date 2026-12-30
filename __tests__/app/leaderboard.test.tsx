import React from "react";
import { render, screen, waitFor } from "@testing-library/react-native";
import Leaderboard from "../../app/leaderboard";
import { LanguageProvider } from "../../lib/language";

const mockRpc = jest.fn();
const mockProfile = jest.fn();

// The upgrade banner has its own tests and reads billing state.
jest.mock("../../components/PlusUpsell", () => () => null);
jest.mock("@expo/vector-icons/Ionicons", () => () => null);
jest.mock("expo-router", () => ({ router: { replace: jest.fn(), push: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "me" } } }) },
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => mockProfile() }) }) }),
  },
}));

const entry = (over: Record<string, unknown>) => ({ id: "x", display_name: "Student", avatar_url: null, weekly_xp: 0, current_streak: 0, longest_streak: 0, league: "Bronze", ...over });
const renderBoard = () => render(<LanguageProvider><Leaderboard /></LanguageProvider>);

describe("Leaderboard", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockProfile.mockResolvedValue({ data: { leaderboard_opt_in: true, consent_set_at: "2026-12-01", show_streak_xp: true } });
  });
  afterEach(() => { jest.useRealTimers(); jest.clearAllMocks(); });

  it("ranks entries, marks the viewer and shows XP and streaks", async () => {
    mockRpc.mockResolvedValue({ data: [entry({ id: "a", display_name: "Maya", weekly_xp: 420, current_streak: 4 }), entry({ id: "me", display_name: "Yazan", weekly_xp: 150 })], error: null });
    renderBoard();
    expect(await screen.findByText("Maya")).toBeTruthy();
    expect(screen.getByText("420 XP")).toBeTruthy();
    expect(screen.getByText("4 day streak")).toBeTruthy();
    expect(screen.getByText("You")).toBeTruthy();
    expect(screen.queryByText("You're viewing only")).toBeNull();
  });

  it("says when a student keeps their stats hidden", async () => {
    mockRpc.mockResolvedValue({ data: [entry({ id: "a", display_name: "Student 4821", weekly_xp: null, current_streak: null })], error: null });
    renderBoard();
    expect(await screen.findByText("Stats hidden")).toBeTruthy();
  });

  it("tells viewers who have not joined how to appear", async () => {
    mockProfile.mockResolvedValue({ data: { leaderboard_opt_in: false, consent_set_at: null, show_streak_xp: false } });
    mockRpc.mockResolvedValue({ data: [entry({ id: "a", display_name: "Maya", weekly_xp: 10 })], error: null });
    renderBoard();
    expect(await screen.findByText("You're viewing only")).toBeTruthy();
  });

  it("shows an empty state and an error state with a retry", async () => {
    mockRpc.mockResolvedValueOnce({ data: [], error: null });
    const view = renderBoard();
    expect(await screen.findByText("No one is on the board yet")).toBeTruthy();
    view.unmount();
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    renderBoard();
    await waitFor(() => expect(screen.getByText("Try again")).toBeTruthy());
  });
});
