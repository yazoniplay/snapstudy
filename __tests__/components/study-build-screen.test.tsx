import React from "react";
import { act, render, screen } from "@testing-library/react-native";
import StudyBuildScreen from "../../components/StudyBuildScreen";
import { ThemeProvider } from "../../lib/theme";
import { LanguageProvider } from "../../lib/language";

jest.mock("@expo/vector-icons/Ionicons", () => () => null);
jest.mock("../../lib/supabase", () => ({ supabase: {} }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const steps = ["Reading your notes", "Extracting key concepts", "Building flashcards and quiz", "Validating your study set"];
const ui = (index: number) => (
  <ThemeProvider><LanguageProvider><StudyBuildScreen steps={steps} index={index} language="en" hint="Reading your notes and creating practice." /></LanguageProvider></ThemeProvider>
);

describe("StudyBuildScreen", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows the title, the current step on the card and every step in the list", () => {
    render(ui(0));
    expect(screen.getByText("Building your study set")).toBeTruthy();
    expect(screen.getByText("Step 1 of 4")).toBeTruthy();
    steps.forEach(step => expect(screen.getAllByText(step).length).toBeGreaterThan(0));
  });

  it("flips the card to the next step when the index advances", async () => {
    const view = render(ui(0));
    view.rerender(ui(1));
    await act(async () => { jest.advanceTimersByTime(500); });
    expect(screen.getByText("Step 2 of 4")).toBeTruthy();
  });

  it("announces the running step to screen readers", () => {
    render(ui(2));
    expect(screen.getByRole("progressbar").props.accessibilityLabel).toContain("Building flashcards and quiz");
  });
});
