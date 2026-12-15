import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import BottomNav from "../../components/BottomNav";
import SlidingTabs from "../../components/SlidingTabs";
import { LanguageProvider } from "../../lib/language";

const mockReplace = jest.fn();
let mockPath = "/";

jest.mock("@expo/vector-icons/Ionicons", () => () => null);
jest.mock("expo-router", () => ({ router: { replace: (...args: unknown[]) => mockReplace(...args), push: jest.fn() }, usePathname: () => mockPath }));
jest.mock("../../components/GlassSurface", () => ({ __esModule: true, default: ({ children }: { children: React.ReactNode }) => require("react-native").View && children }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const wrap = (node: React.ReactElement) => render(<LanguageProvider>{node}</LanguageProvider>);

describe("BottomNav", () => {
  beforeEach(() => { jest.useFakeTimers(); mockPath = "/"; });
  afterEach(() => { jest.useRealTimers(); jest.clearAllMocks(); });

  it("marks the current route as selected", () => {
    mockPath = "/progress";
    wrap(<BottomNav />);
    expect(screen.getByRole("button", { name: "Progress" }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole("button", { name: "Library" }).props.accessibilityState).toMatchObject({ selected: false });
  });

  it("selects nothing on a route outside the bar", () => {
    mockPath = "/privacy";
    wrap(<BottomNav />);
    screen.getAllByRole("button").forEach(button => expect(button.props.accessibilityState).toMatchObject({ selected: false }));
  });

  it("navigates when an item is pressed", () => {
    wrap(<BottomNav />);
    fireEvent.press(screen.getByRole("button", { name: "Account" }));
    expect(mockReplace).toHaveBeenCalledWith("/account");
  });
});

describe("SlidingTabs", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.useRealTimers(); jest.clearAllMocks(); });
  const tabs = [{ key: "summary", label: "Summary" }, { key: "quiz", label: "Quiz" }, { key: "cards", label: "Flashcards" }] as const;

  it("shows the active tab as selected and reports presses", () => {
    const onPress = jest.fn();
    wrap(<SlidingTabs tabs={[...tabs]} active="quiz" onPress={onPress} />);
    expect(screen.getByRole("tab", { name: "Quiz" }).props.accessibilityState).toMatchObject({ selected: true });
    fireEvent.press(screen.getByRole("tab", { name: "Flashcards" }));
    expect(onPress).toHaveBeenCalledWith("cards");
  });

  it("tolerates the active tab being measured after the first render", () => {
    wrap(<SlidingTabs tabs={[...tabs]} active="summary" onPress={jest.fn()} />);
    fireEvent(screen.getByRole("tab", { name: "Summary" }), "layout", { nativeEvent: { layout: { x: 4, y: 0, width: 90, height: 36 } } });
    expect(screen.getAllByRole("tab")).toHaveLength(3);
  });
});
