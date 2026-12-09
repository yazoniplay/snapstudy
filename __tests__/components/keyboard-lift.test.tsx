import React from "react";
import { Keyboard, Text } from "react-native";
import { render } from "@testing-library/react-native";
import KeyboardLift, { keyboardOverlap } from "../../components/KeyboardLift";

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

describe("KeyboardLift", () => {
  it("listens for show and hide and removes both listeners on unmount", () => {
    const remove = jest.fn();
    const add = jest.spyOn(Keyboard, "addListener").mockReturnValue({ remove } as never);
    const view = render(<KeyboardLift><Text>input</Text></KeyboardLift>);
    expect(add).toHaveBeenCalledTimes(2);
    view.unmount();
    expect(remove).toHaveBeenCalledTimes(2);
    add.mockRestore();
  });
});
