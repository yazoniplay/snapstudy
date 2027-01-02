import AsyncStorage from "@react-native-async-storage/async-storage";
import { awardXP, buyStreakFreeze, chooseBuddy, claimChallenge, getChallenges, loadGamification, subscribeCelebrations, type Celebration } from "../../lib/gamification";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("../../lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null }, error: null }), getUser: async () => ({ data: { user: null }, error: null }) } } }));

const quizReward = async () => (await loadGamification()).coins;
const challenge = async (id: string) => getChallenges(await loadGamification()).find(item => item.id === id)!;

beforeEach(() => AsyncStorage.clear());

test("a finished challenge announces itself and pays once, even when tapped twice", async () => {
  const seen: Celebration[] = [];
  const stop = subscribeCelebrations(notice => seen.push(notice));
  await awardXP("quiz:1", 10, "quiz", "Quiz completed", { quizzesCompleted: 1 });
  expect(seen).toContainEqual(expect.objectContaining({ kind: "challenge", title: "Finish a quiz", coins: 20 }));
  const before = await quizReward();
  const { claimId } = await challenge("quiz");
  await Promise.all([claimChallenge(claimId), claimChallenge(claimId)]);
  expect(await quizReward()).toBe(before + 20);
  expect((await challenge("quiz")).claimed).toBe(true);
  stop();
});

test("an unfinished challenge can't be claimed", async () => {
  await claimChallenge((await challenge("focus")).claimId);
  expect(await quizReward()).toBe(0);
});

test("the shop refuses what can't be afforded and charges once for what can", async () => {
  await buyStreakFreeze();
  expect((await loadGamification()).streakFreezes).toBe(0);
  await AsyncStorage.setItem("snapstudy:gamification:v1", JSON.stringify({ coins: 350 }));
  await buyStreakFreeze();
  await chooseBuddy("wink");
  await chooseBuddy("reading");
  await chooseBuddy("wink");
  const state = await loadGamification();
  expect(state).toMatchObject({ coins: 50, streakFreezes: 1, buddy: "wink", buddies: ["wink"] });
});
