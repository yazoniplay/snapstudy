import React from "react";
// @ts-expect-error react-test-renderer ships no type declarations in this project.
import TestRenderer, { act } from "react-test-renderer";
import AnswerSheet from "../../components/AnswerSheet";
import Mascot from "../../components/Mascot";

jest.mock("../../lib/sounds", () => ({ playSound: jest.fn() }));
jest.mock("../../lib/language", () => ({ useLanguage: () => ({ language: "en" }) }));
jest.mock("../../lib/theme", () => ({ useTheme: () => ({ colors: { surface: "#000" }, fontScale: "normal" }) }));
jest.mock("../../components/LocalizedText", () => ({ LocalizedText: require("react-native").Text }));
jest.mock("@expo/vector-icons/Ionicons", () => "Ionicons");

const sheet = (props: Partial<React.ComponentProps<typeof AnswerSheet>>) => {
  let tree!: any;
  act(() => { tree = TestRenderer.create(<AnswerSheet correct turn={0} inARow={1} actionLabel="Next" onContinue={() => {}} {...props} />); });
  return tree;
};

test("a right answer celebrates and counts a run of three", () => {
  const first = sheet({});
  expect(first.root.findByType(Mascot).props).toMatchObject({ pose: "cheer", celebrate: true });
  const run = sheet({ inARow: 3, turn: 2 });
  expect(JSON.stringify(run.toJSON())).toContain("3 in a row!");
  act(() => { first.unmount(); run.unmount(); });
});

test("a wrong answer stays gentle and still moves on", () => {
  const onContinue = jest.fn();
  const tree = sheet({ correct: false, inARow: 0, onContinue });
  expect(tree.root.findByType(Mascot).props).toMatchObject({ pose: "confused", celebrate: false });
  act(() => { tree.root.findByProps({ accessibilityLabel: "Next", accessibilityRole: "button" }).props.onPress(); });
  expect(onContinue).toHaveBeenCalled();
  act(() => { tree.unmount(); });
});
