import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import MobileHome from "../../components/MobileHome";
import { LanguageProvider } from "../../lib/language";
import type { ThemeColors } from "../../lib/theme";

// The upgrade banner has its own tests and reads billing state.
jest.mock("../../components/PlusUpsell", () => () => null);
jest.mock("@expo/vector-icons/Ionicons", () => () => null);
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("../../lib/supabase", () => ({ supabase: {} }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const light: ThemeColors = {
  bg: "#F2F8FC", surface: "#FFFFFF", surfaceAlt: "#EAF4F9", border: "#D7E6EF", text: "#102B50", muted: "#526D82", subtle: "#7891A3",
  accent: "#167FA6", accentSoft: "#DDF3F7", input: "#F7FBFD", onAccent: "#FFFFFF", danger: "#B42345", dangerBorder: "#F1CAD3",
};
const base = {
  c: light, language: "en", locale: "en-US", latestPreview: "Plants turn light into chemical energy.",
  todaySessions: 1, dailyGoal: 2, streak: 3, level: { level: 2, progress: 0.4, progressXp: 40, neededXp: 100 }, rankTitle: "Scholar",
  busy: false, onOpenSession: jest.fn(), onCreate: jest.fn(), onScan: jest.fn(), onNotes: jest.fn(), onPhotos: jest.fn(),
  emptyLibrary: <Text>sample sets</Text>,
};
const session = { id: "a", topic: "Biology: Photosynthesis", createdAt: Date.UTC(2026, 11, 8) };
const wrap = (props: Partial<typeof base> & { sessions: typeof session[] }) => render(<LanguageProvider><MobileHome {...base} {...props} /></LanguageProvider>);

describe("MobileHome", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.useRealTimers(); jest.clearAllMocks(); });

  it("shows goal progress, streak and level", () => {
    wrap({ sessions: [session] });
    expect(screen.getByText("1 session left")).toBeTruthy();
    expect(screen.getByText("3 day streak")).toBeTruthy();
    expect(screen.getByText("Level 2 · Scholar")).toBeTruthy();
  });

  it("continues the latest study set when the card is pressed", () => {
    wrap({ sessions: [session] });
    fireEvent.press(screen.getByText("Continue studying"));
    expect(base.onOpenSession).toHaveBeenCalledWith("a");
  });

  it("shows the first-set prompt and sample sets when the library is empty", () => {
    wrap({ sessions: [] });
    expect(screen.getByText("Create your first study set")).toBeTruthy();
    expect(screen.getByText("sample sets")).toBeTruthy();
    fireEvent.press(screen.getAllByText("Scan notes")[0]);
    expect(base.onCreate).toHaveBeenCalled();
  });

  it("reports goal reached once the daily goal is met", () => {
    wrap({ sessions: [session], todaySessions: 2 });
    expect(screen.getByText("Goal reached")).toBeTruthy();
  });
});
