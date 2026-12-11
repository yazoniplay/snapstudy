import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import AICoach from "../../app/ai-coach";
import { LanguageProvider } from "../../lib/language";

const mockInvoke = jest.fn();
const mockRpc = jest.fn();

jest.mock("@expo/vector-icons/Ionicons", () => { const I = () => null; I.glyphMap = {}; return I; });
jest.mock("expo-router", () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock("expo-av", () => ({ Audio: { Sound: { createAsync: jest.fn() }, setAudioModeAsync: jest.fn() } }));
jest.mock("expo-speech-recognition", () => ({
  ExpoSpeechRecognitionModule: { abort: jest.fn(), stop: jest.fn(), start: jest.fn(), requestPermissionsAsync: jest.fn() },
  useSpeechRecognitionEvent: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("../../components/DailyAIUsage", () => () => null);
jest.mock("../../lib/cloud-study-data", () => ({
  loadStudyData: jest.fn(async (key: string, fallback: unknown) => key === "sessions" ? [{ id: "s1", topic: "Photosynthesis" }] : fallback),
  saveStudyData: jest.fn(),
}));
jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "u" } } }) },
    rpc: (...args: unknown[]) => mockRpc(...args),
    functions: { invoke: (...args: unknown[]) => mockInvoke(...args) },
  },
}));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const renderCoach = () => render(<LanguageProvider><AICoach /></LanguageProvider>);

describe("AI coach", () => {
  beforeEach(() => {
    mockRpc.mockResolvedValue({ data: { accepted: true, version: "2026-12-01-v2", sessionTopicsOptIn: true }, error: null });
    mockInvoke.mockImplementation(async (name: string, { body }: { body: { action?: string } }) => {
      if (name === "coach-tts" && body.action === "list-voices") {
        return { data: { voices: ["A", "B", "C", "D"].map((n, i) => ({ id: "v" + i, name: n, gender: "feminine" })) }, error: null };
      }
      if (name === "study-chat") return { data: { message: "Plants turn light into sugar." }, error: null };
      return { data: null, error: null };
    });
  });
  afterEach(() => jest.clearAllMocks());

  it("shows the study-set context and starter prompts once consent is given", async () => {
    renderCoach();
    expect(await screen.findByText("Hey! What shall we learn?")).toBeTruthy();
    expect(screen.getByText("Explain Photosynthesis simply")).toBeTruthy();
  });

  it("sends a typed question and renders the written answer", async () => {
    renderCoach();
    fireEvent.changeText(await screen.findByPlaceholderText("Ask your coach…"), "What is a chloroplast?");
    fireEvent.press(screen.getByLabelText("Send"));
    expect(await screen.findByText("What is a chloroplast?")).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Plants turn light into sugar/)).toBeTruthy());
    const call = mockInvoke.mock.calls.find(([name]) => name === "study-chat");
    expect(call?.[1].body.feature).toBe("ai_coach");
  });
});
