import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { LocalizedText, LocalizedTextInput } from "../../components/LocalizedText";
import { LanguageProvider, useLanguage } from "../../lib/language";
import { ThemeProvider, useTheme } from "../../lib/theme";

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn().mockResolvedValue(null),
    multiGet: jest.fn().mockResolvedValue([
      ["snapstudy:theme", null],
      ["snapstudy:accent", null],
      ["snapstudy:font-scale", null],
    ]),
    setItem: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

function Probe() {
  const { setFontScale } = useTheme();
  const { setLanguage } = useLanguage();
  return (
    <>
      <LocalizedText testID="sample-text" style={{ fontSize: 20, lineHeight: 24 }}>Readable text</LocalizedText>
      <LocalizedTextInput testID="sample-input" style={{ fontSize: 16, lineHeight: 20 }} value="" onChangeText={() => {}} />
      <Pressable testID="huge-text" onPress={() => setFontScale("extra-large")} />
      <Pressable testID="arabic" onPress={() => setLanguage("ar")} />
    </>
  );
}

describe("localized text accessibility", () => {
  function renderProbe() {
    return render(
      <ThemeProvider>
        <LanguageProvider>
          <Probe />
        </LanguageProvider>
      </ThemeProvider>,
    );
  }

  test("applies the extra-large type scale app-wide", () => {
    renderProbe();
    fireEvent.press(screen.getByTestId("huge-text"));
    const style = StyleSheet.flatten(screen.getByTestId("sample-text").props.style);
    expect(style.fontSize).toBe(27);
    expect(style.lineHeight).toBeCloseTo(32.4);
    const inputStyle = StyleSheet.flatten(screen.getByTestId("sample-input").props.style);
    expect(inputStyle.fontSize).toBe(21.6);
    expect(inputStyle.lineHeight).toBe(27);
  });

  test("switches text and input direction for Arabic", () => {
    renderProbe();
    fireEvent.press(screen.getByTestId("arabic"));
    const textStyle = StyleSheet.flatten(screen.getByTestId("sample-text").props.style);
    const inputStyle = StyleSheet.flatten(screen.getByTestId("sample-input").props.style);
    expect(textStyle.writingDirection).toBe("rtl");
    expect(inputStyle.writingDirection).toBe("rtl");
    expect(screen.getByTestId("sample-input").props.textAlign).toBe("right");
  });
});
