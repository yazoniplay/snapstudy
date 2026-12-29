jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    multiGet: jest.fn().mockResolvedValue([
      ["snapstudy:theme", null],
      ["snapstudy:accent", null],
    ]),
    setItem: jest.fn().mockResolvedValue(undefined),
  },
}));

import React from "react";
import { Pressable, Text } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ThemeProvider, useTheme } from "../../lib/theme";

function ThemeProbe() {
  const { mode, colors, setMode, setAccentColor } = useTheme();

  return (
    <>
      <Text testID="theme-value">{mode + ":" + colors.accent}</Text>
      <Pressable testID="set-light" onPress={() => setMode("light")}>
        <Text>Light</Text>
      </Pressable>
      <Pressable testID="set-accent" onPress={() => setAccentColor("#123456")}>
        <Text>Accent</Text>
      </Pressable>
      <Pressable testID="set-invalid" onPress={() => setAccentColor("blue")}>
        <Text>Invalid</Text>
      </Pressable>
    </>
  );
}

describe("theme provider", () => {
  test("provides the default dark palette", () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("theme-value").props.children).toBe("dark:#20BFC0");
  });

  test("updates the theme mode and persists the selection", () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    fireEvent.press(screen.getByTestId("set-light"));

    expect(screen.getByTestId("theme-value").props.children).toBe("light:#20BFC0");
    expect(AsyncStorage.setItem).toHaveBeenCalledWith("snapstudy:theme", "light");
  });

  test("accepts valid accent colors and rejects invalid values", () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    fireEvent.press(screen.getByTestId("set-accent"));
    expect(screen.getByTestId("theme-value").props.children).toBe("dark:#123456");

    fireEvent.press(screen.getByTestId("set-invalid"));
    expect(screen.getByTestId("theme-value").props.children).toBe("dark:#123456");
  });
});
