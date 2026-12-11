import React from "react";
import { Keyboard, Text } from "react-native";
import { render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import KeyboardLift, { inputResidual, keyboardOverlap } from "../../components/KeyboardLift";

describe("keyboardOverlap", () => {
  it("returns how much of the view the keyboard covers", () => {
    expect(keyboardOverlap(0, 800, 500, 300)).toBe(300);
    expect(keyboardOverlap(100, 600, 500, 300)).toBe(200);
  });

  it("returns 0 when the system already resized the window above the keyboard", () => {
    expect(keyboardOverlap(0, 500, 500, 300)).toBe(0);
    expect(keyboardOverlap(0, 400, 500, 300)).toBe(0);
  });

  it("falls back to the keyboard height when the view could not be measured", () => {
    expect(keyboardOverlap(0, 0, 500, 300)).toBe(300);
  });
});

describe("inputResidual", () => {
  it("asks for more lift when the focused input is still under the keyboard", () => {
    // keyboard reported at 500, 24 nav bar, 14 gap: input must end above 462
    expect(inputResidual(480, 500, 24)).toBe(18);
  });

  it("asks for nothing when the input already clears the keyboard", () => {
    expect(inputResidual(440, 500, 24)).toBe(0);
    expect(inputResidual(462, 500, 24)).toBe(0);
  });

  it("ignores a negative navigation inset", () => {
    expect(inputResidual(500, 500, -10)).toBe(14);
  });
});

describe("KeyboardLift", () => {
  it("listens for show and hide and removes both listeners on unmount", () => {
    const remove = jest.fn();
    const add = jest.spyOn(Keyboard, "addListener").mockReturnValue({ remove } as never);
    const view = render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 320, height: 640 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } }}>
        <KeyboardLift><Text>input</Text></KeyboardLift>
      </SafeAreaProvider>,
    );
    expect(add).toHaveBeenCalledTimes(2);
    view.unmount();
    expect(remove).toHaveBeenCalledTimes(2);
    add.mockRestore();
  });
});
