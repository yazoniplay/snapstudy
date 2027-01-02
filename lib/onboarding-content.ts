import { msg, tr, type AppLanguage } from "./i18n/translate";

/** Stored in the account, so these values stay English whatever language is shown. */
export const SUBJECTS = [
  { value: "Maths", icon: "calculator", tone: "#3B82F6" },
  { value: "Science", icon: "flask", tone: "#12A594" },
  { value: "English", icon: "book", tone: "#E5735A" },
  { value: "Languages", icon: "chatbubbles", tone: "#8B6FE8" },
  { value: "History", icon: "hourglass", tone: "#D69524" },
  { value: "Geography", icon: "earth", tone: "#3DA35D" },
  { value: "Other", icon: "shapes", tone: "#6B8AA8" },
] as const;
export type Subject = (typeof SUBJECTS)[number]["value"];

export const GOALS = [
  { value: "10", minutes: 10, flame: 84 },
  { value: "20", minutes: 20, flame: 112 },
  { value: "30", minutes: 30, flame: 144 },
] as const;
export type Goal = (typeof GOALS)[number]["value"];

export const STEP_COUNT = 5;

type Card = { question: string; answer: string };

export function onboardingCopy(language: AppLanguage) {
  const t = (english: string, vars?: Record<string, string | number>) => tr(english, vars, language);
  return {
    subjectNames: { Maths: t("Maths"), Science: t("Science"), English: t("English"), Languages: t("Languages"), History: t("History"), Geography: t("Geography"), Other: t("Something else") },
    subjectsTitle: t("What are you studying?"),
    subjectsSub: t("Pick as many as you like."),
    pickOne: t("Pick a subject to continue"),
    continue: t("Continue"),
    tryTitle: t("Try your first card"),
    trySub: t("Answer in your head, then tap the card."),
    tapToFlip: t("Tap to see the answer"),
    answer: t("Answer"),
    gotIt: t("I knew it"),
    notYet: t("Not yet"),
    gotItNote: t("Nice. That's the whole idea: recall first, then check."),
    notYetNote: t("That's fine. Cards you miss are the ones worth seeing again."),
    yourNotes: t("SnapStudy makes cards like this from photos of your own notes."),
    skip: t("Skip this"),
    goalTitle: t("How long each day?"),
    goalSub: t("Pick what you can keep up on a bad day."),
    minutes: t("min"),
    goalNames: { "10": t("Quick"), "20": t("Steady"), "30": t("Serious") },
    weekly: (minutes: number) => t("{minutes} minutes a week", { minutes }),
    rankTitle: t("Join the weekly leaderboard?"),
    rankSub: t("You can change this any time in your account."),
    rankNo: t("Keep me private"),
    rankNoSub: t("Study on your own."),
    rankYes: t("Compete"),
    rankYesSub: t("Earn XP and climb the weekly ranking."),
    birthYear: t("Birth year"),
    birthChoose: t("Choose"),
    birthWhy: t("Without it you stay hidden. Younger students need a guardian's consent to appear."),
    birthSheet: t("Choose your birth year"),
    clear: t("Clear"),
    readyTitle: t("Light your first flame"),
    readySub: t("Finish one study session today and your streak begins."),
    yourPlan: t("Your setup"),
    perDay: (minutes: number) => t("{minutes} minutes a day", { minutes }),
    ranked: t("On the leaderboard"),
    private: t("Private"),
    free: t("Free includes 5 AI credits a day."),
    upgradeTitle: t("Want more?"),
    upgrade: t("Plus: 60 credits a day, 79 kr/month. Pro: 150, 130 kr/month."),
    seePlans: t("See plans"),
    start: t("Start studying"),
    back: t("Back"),
    exit: t("Save and sign out"),
    theme: t("Switch light or dark"),
    saveFailed: t("Couldn't save your setup. Try again."),
    progress: (step: number) => t("Step {step} of {total}", { step, total: STEP_COUNT }),
  };
}
export type OnboardingCopy = ReturnType<typeof onboardingCopy>;

const CARDS: Record<Subject, Card> = {
  Maths: { question: msg("What is 15% of 80?"), answer: "12" },
  Science: { question: msg("Which gas do plants take in during photosynthesis?"), answer: msg("Carbon dioxide") },
  English: { question: msg("What is a metaphor?"), answer: msg("Describing one thing as another to compare them, like “time is a thief”.") },
  Languages: { question: msg("How do you say “thank you” in Spanish?"), answer: "Gracias" },
  History: { question: msg("In which year did the Berlin Wall fall?"), answer: "1989" },
  Geography: { question: msg("What is the capital of Australia?"), answer: msg("Canberra") },
  Other: { question: msg("Why does spacing out revision help you remember?"), answer: msg("Recalling something after a break makes the memory stronger.") },
};

/** A real question from the first subject the student picked. */
export const sampleCard = (language: AppLanguage, subjects: readonly string[]): Card => {
  const card = CARDS[SUBJECTS.find(item => item.value === subjects[0])?.value ?? "Other"];
  return { question: tr(card.question, undefined, language), answer: tr(card.answer, undefined, language) };
};
