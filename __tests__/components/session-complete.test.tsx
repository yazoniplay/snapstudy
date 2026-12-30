import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import SessionComplete from "../../components/SessionComplete";
import { LanguageProvider } from "../../lib/language";

// The upgrade banner has its own tests and reads billing state.
jest.mock("../../components/PlusUpsell", () => () => null);
jest.mock("@expo/vector-icons/Ionicons", () => () => null);
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("../../lib/supabase", () => ({ supabase: { auth: { getUser: async () => ({ data: { user: null } }) }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }), upsert: async () => ({}) }) } }));

describe("SessionComplete", () => {
  it("shows the result and lets the student leave or go again", async () => {
    const onDone = jest.fn(), onAgain = jest.fn();
    render(<LanguageProvider><SessionComplete title="Quiz complete" result="8/10" summary="Score: 80%" xp={25} onDone={onDone} onAgain={onAgain} againLabel="Retake quiz" /></LanguageProvider>);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByText("8/10")).toBeTruthy();
    expect(screen.getByText("+25 XP")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Finish studying" }));
    fireEvent.press(screen.getByRole("button", { name: "Retake quiz" }));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onAgain).toHaveBeenCalledTimes(1);
  });
});
