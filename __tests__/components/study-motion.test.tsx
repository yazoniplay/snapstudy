import React from "react";
import { Text } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import FlipCard from "../../components/FlipCard";
import QuizOption from "../../components/QuizOption";
import AnimatedBar from "../../components/AnimatedBar";

jest.mock("@expo/vector-icons/Ionicons", () => () => null);

describe("FlipCard", () => {
  const card = (flipped: boolean, onPress = jest.fn()) => render(
    <FlipCard flipped={flipped} onPress={onPress} accessibilityLabel="Reveal answer" resetKey={0} front={<Text>What is 2+2?</Text>} back={<Text>4</Text>} />,
  );

  it("renders both faces and reports presses", () => {
    const onPress = jest.fn();
    card(false, onPress);
    expect(screen.getByText("What is 2+2?")).toBeTruthy();
    expect(screen.getByText("4", { hidden: true })).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Reveal answer" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("hides the face that is turned away from assistive technology", () => {
    const { toJSON } = card(true);
    const json = JSON.stringify(toJSON());
    expect(json).toContain('"accessibilityElementsHidden":true');
  });
});

describe("QuizOption", () => {
  it("does not fire when locked", () => {
    const onPress = jest.fn();
    render(<QuizOption state="dim" disabled onPress={onPress} accessibilityLabel="B. Paris" style={{}}><Text>B. Paris</Text></QuizOption>);
    fireEvent.press(screen.getByRole("button", { name: "B. Paris" }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("fires when idle", () => {
    const onPress = jest.fn();
    render(<QuizOption state="idle" disabled={false} onPress={onPress} accessibilityLabel="A. Rome" style={{}}><Text>A. Rome</Text></QuizOption>);
    fireEvent.press(screen.getByRole("button", { name: "A. Rome" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("AnimatedBar", () => {
  it("exposes progress to assistive technology and clamps it", () => {
    render(<AnimatedBar value={1.7} trackStyle={{}} fillStyle={{}} />);
    expect(screen.getByRole("progressbar").props.accessibilityValue).toMatchObject({ now: 100 });
  });
});
