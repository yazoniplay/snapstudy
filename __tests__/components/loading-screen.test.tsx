import React from "react";
import { act, render, screen } from "@testing-library/react-native";
import LoadingScreen from "../../components/LoadingScreen";
import { ThemeProvider } from "../../lib/theme";
import { LanguageProvider } from "../../lib/language";

jest.mock("../../components/SnapStudyMark", () => "SnapStudyMark");
jest.mock("../../lib/supabase", () => ({ supabase: {} }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const mount = () => render(<ThemeProvider><LanguageProvider><LoadingScreen /></LanguageProvider></ThemeProvider>);

describe("LoadingScreen", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows the wordmark and exposes a progress role for screen readers", async () => {
    const view = mount();
    expect(screen.getByText("SnapStudy")).toBeTruthy();
    expect(screen.getByRole("progressbar")).toBeTruthy();
    await act(async () => { view.unmount(); });
  });

  it("cancels its pending wave timer when unmounted early", async () => {
    const clearSpy = jest.spyOn(global, "clearTimeout");
    const view = mount();
    await act(async () => { jest.advanceTimersByTime(100); });
    await act(async () => { view.unmount(); });
    expect(clearSpy).toHaveBeenCalled();
    await expect(act(async () => { jest.advanceTimersByTime(5000); })).resolves.not.toThrow();
    clearSpy.mockRestore();
  });
});
