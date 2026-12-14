import { extractJson } from "./extract-json.ts";

export type LessonSkill = "recall" | "explain" | "apply" | "transfer";
export type LessonConcept = {
  id: string;
  name: string;
  description: string;
  importance: number;
  prerequisiteIds: string[];
};
export type LessonFlashcard = { question: string; answer: string; conceptIds: string[]; skill: LessonSkill };
export type LessonQuizQuestion = {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  topic?: string;
  conceptIds: string[];
  skill: LessonSkill;
};
export type LessonPracticeQuestion = { question: string; answer: string; conceptIds: string[]; skill: LessonSkill };
export type ParsedLesson = {
  topic: string;
  sourceLanguage: string;
  summary: string;
  concepts: LessonConcept[];
  flashcards: LessonFlashcard[];
  quiz: LessonQuizQuestion[];
  practiceTest: LessonPracticeQuestion[];
  partial: boolean;
  issues: string[];
};

type JsonRecord = Record<string, unknown>;

function record(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonRecord
    : null;
}

function text(value: unknown, maxLength: number): string {
  const normalized = typeof value === "string"
    ? value.trim()
    : typeof value === "number" && Number.isFinite(value)
    ? String(value)
    : "";
  return normalized.slice(0, maxLength);
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function answerIndex(value: unknown, options: string[]): number | null {
  if (typeof value === "number" && Number.isInteger(value)) {
    return value;
  }

  if (typeof value !== "string") return null;

  const normalized = value.trim();
  const letter = normalized.toUpperCase().match(/^([A-D])(?:[.)])?$/);
  if (letter) return letter[1].charCodeAt(0) - 65;

  const numeric = Number(normalized);
  if (Number.isInteger(numeric) && normalized !== "") return numeric;

  const exact = options.findIndex(
    (option) => option.toLocaleLowerCase() === normalized.toLocaleLowerCase(),
  );
  return exact >= 0 ? exact : null;
}

function repairTruncatedJson(raw: string): string {
  const source = String(raw || "")
    .trim()
    .replace(/^\uFEFF/, "")
    .replace(/^\s*```(?:json|javascript|js)?\s*/i, "")
    .replace(/\s*```\s*$/, "");
  const first = source.indexOf("{");
  if (first < 0) return source;

  const stack: string[] = [];
  let inString = false;
  let escaped = false;

  for (let index = first; index < source.length; index++) {
    const character = source[index];

    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') inString = false;
      continue;
    }

    if (character === '"') {
      inString = true;
    } else if (character === "{") {
      stack.push("}");
    } else if (character === "[") {
      stack.push("]");
    } else if (character === "}" || character === "]") {
      if (stack[stack.length - 1] === character) stack.pop();
    }
  }

  let candidate = source.slice(first);
  if (inString) {
    if (escaped) candidate = candidate.slice(0, -1);
    candidate += '"';
  }

  const trimmed = candidate.trimEnd();
  if (trimmed.endsWith(":")) candidate = trimmed.slice(0, -1);

  while (stack.length) candidate += stack.pop();
  return candidate;
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(extractJson(raw));
  } catch {
    const repaired = repairTruncatedJson(raw);
    return JSON.parse(extractJson(repaired));
  }
}

/**
 * Parses provider output without throwing away usable lesson content.
 * Only responses with no summary and fewer than four valid recall/quiz items fail.
 */
export function parseLesson(raw: string): ParsedLesson {
  const root = record(parseJson(raw));
  if (!root) throw new Error("Provider returned an invalid lesson object");

  const issues: string[] = [];
  const topic = text(root.topic, 120) || "Study session";
  const sourceLanguage = text(root.sourceLanguage, 12) || "auto";
  const summary = text(root.summary, 6000);
  const topicKey = topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "study";
  const concepts = array(root.concepts)
    .map((item) => {
      const value = record(item);
      if (!value) return null;
      const sourceId = text(value.id, 80).toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-|-$/g, "");
      const id = sourceId ? topicKey + "::" + sourceId : "";
      const name = text(value.name, 120);
      const description = text(value.description, 800);
      const importance = typeof value.importance === "number" && Number.isFinite(value.importance)
        ? Math.max(1, Math.min(5, Math.round(value.importance)))
        : 3;
      const prerequisiteIds = array(value.prerequisiteIds)
        .map((entry) => text(entry, 80).toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-|-$/g, ""))
        .filter(Boolean)
        .map((entry) => topicKey + "::" + entry)
        .slice(0, 8);
      return id && name && description ? { id, name, description, importance, prerequisiteIds } : null;
    })
    .filter((item): item is LessonConcept => item !== null)
    .slice(0, 40);
  const conceptIdSet = new Set(concepts.map((item) => item.id));
  const readConceptIds = (value: unknown) => array(value)
    .map((entry) => text(entry, 80).toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-|-$/g, ""))
    .map((id) => topicKey + "::" + id)
    .filter((id) => conceptIdSet.has(id))
    .filter((id, index, list) => list.indexOf(id) === index)
    .slice(0, 6);
  const readSkill = (value: unknown, fallback: LessonSkill): LessonSkill =>
    value === "explain" || value === "apply" || value === "transfer" || value === "recall"
      ? value
      : fallback;

  const rawFlashcards = array(root.flashcards);
  const flashcards = rawFlashcards
    .map((item) => {
      const value = record(item);
      if (!value) return null;
      const question = text(value.question, 300);
      const answer = text(value.answer, 2000);
      return question && answer
        ? { question, answer, conceptIds: readConceptIds(value.conceptIds), skill: "recall" as LessonSkill }
        : null;
    })
    .filter((item): item is LessonFlashcard => item !== null)
    .slice(0, 20);

  const rawQuiz = array(root.quiz);
  const quiz = rawQuiz
    .map((item) => {
      const value = record(item);
      if (!value) return null;

      const question = text(value.question, 300);
      const options = array(value.options)
        .map((option) => text(option, 240))
        .filter(Boolean);
      const answer = answerIndex(value.answer, options);
      const explanation = text(value.explanation, 700);
      const topicValue = text(value.topic, 120);

      if (
        !question ||
        options.length !== 4 ||
        answer === null ||
        answer < 0 ||
        answer > 3 ||
        !explanation
      ) {
        return null;
      }

      return {
        question,
        options,
        answer,
        explanation,
        ...(topicValue ? { topic: topicValue } : {}),
        conceptIds: readConceptIds(value.conceptIds),
        skill: readSkill(value.skill, "recall"),
      };
    })
    .filter((item): item is LessonQuizQuestion => item !== null)
    .slice(0, 20);

  const rawPractice = array(root.practiceTest);
  const practiceTest = rawPractice
    .map((item) => {
      const value = record(item);
      if (!value) return null;
      const question = text(value.question, 500);
      const answer = text(value.answer, 4000);
      return question && answer
        ? { question, answer, conceptIds: readConceptIds(value.conceptIds), skill: readSkill(value.skill, "explain") }
        : null;
    })
    .filter((item): item is LessonPracticeQuestion => item !== null)
    .slice(0, 20);

  if (rawFlashcards.length !== flashcards.length) {
    issues.push("Some malformed flashcards were removed.");
  }
  if (rawQuiz.length !== quiz.length) {
    issues.push("Some malformed quiz questions were removed.");
  }
  if (rawPractice.length !== practiceTest.length) {
    issues.push("Some malformed written-practice questions were removed.");
  }
  if (rawFlashcards.length > 20 || rawQuiz.length > 20 || rawPractice.length > 20) {
    issues.push("Extra items beyond the 20-item safety limit were omitted.");
  }
  if (!summary) issues.push("The provider did not return a summary.");
  else if (!/(^|\n)\s*[-*•]/m.test(summary)) {
    issues.push("The summary was returned as prose rather than bullet points.");
  }
  if (flashcards.length < 8) {
    issues.push(`Only ${flashcards.length} usable flashcards were generated.`);
  }
  if (quiz.length < 8) {
    issues.push(`Only ${quiz.length} usable quiz questions were generated.`);
  }
  if (practiceTest.length < 5) {
    issues.push(
      practiceTest.length === 0
        ? "No written-practice questions were generated."
        : `Only ${practiceTest.length} usable written-practice questions were generated.`,
    );
  }

  if (!summary && flashcards.length < 4 && quiz.length < 4) {
    throw new Error("Provider returned no usable lesson content");
  }

  return {
    topic,
    sourceLanguage,
    summary,
    concepts,
    flashcards,
    quiz,
    practiceTest,
    partial: issues.length > 0,
    issues,
  };
}
