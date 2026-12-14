import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseLesson } from "./lesson-parser.ts";

function flashcards(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    question: `Question ${index + 1}?`,
    answer: `Answer ${index + 1}`,
  }));
}

function quiz(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    question: `Quiz question ${index + 1}?`,
    options: ["A", "B", "C", "D"],
    answer: index % 4,
    explanation: "The selected option is correct.",
  }));
}

function practiceTest(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    question: `Explain concept ${index + 1}.`,
    answer: "A useful model answer.",
  }));
}

function response(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    topic: "Cells",
    sourceLanguage: "en",
    summary: "- Cells are the basic unit of life.\n- Cells carry out essential processes.",
    flashcards: flashcards(8),
    quiz: quiz(8),
    practiceTest: practiceTest(5),
    ...overrides,
  });
}

Deno.test("accepts seven flashcards and marks the lesson partial", () => {
  const result = parseLesson(response({ flashcards: flashcards(7) }));

  assertEquals(result.flashcards.length, 7);
  assertEquals(result.partial, true);
  assert(result.issues.some((issue) => issue.includes("7 usable flashcards")));
});

Deno.test("repairs a response truncated inside an answer string and its arrays", () => {
  const truncated =
    '{"topic":"Cells","sourceLanguage":"en","summary":"Cells are the basic unit of life.","flashcards":[{"question":"What is a cell?","answer":"The basic unit';
  const result = parseLesson(truncated);

  assertEquals(result.topic, "Cells");
  assertEquals(result.flashcards.length, 1);
  assertEquals(result.flashcards[0].answer, "The basic unit");
  assertEquals(result.partial, true);
});

Deno.test("drops malformed quiz items but keeps valid questions", () => {
  const questions = quiz(8);
  questions[0] = {
    question: "Missing explanation?",
    options: ["A", "B", "C", "D"],
    answer: 0,
    explanation: "",
  };
  questions[1] = {
    question: "Only three options?",
    options: ["A", "B", "C"],
    answer: 0,
    explanation: "This item is malformed.",
  };

  const result = parseLesson(response({ quiz: questions }));

  assertEquals(result.quiz.length, 6);
  assertEquals(result.partial, true);
  assert(result.issues.some((issue) => issue.includes("malformed quiz")));
});

Deno.test("accepts a paragraph summary rather than rejecting the entire lesson", () => {
  const paragraph = "Cells are the basic unit of life. They perform essential functions.";
  const result = parseLesson(response({ summary: paragraph }));

  assertEquals(result.summary, paragraph);
  assertEquals(result.partial, true);
  assert(result.issues.some((issue) => issue.includes("prose")));
});

Deno.test("coerces letter answers into zero-based option indices", () => {
  const questions = quiz(8);
  questions[0].answer = "C" as unknown as number;

  const result = parseLesson(response({ quiz: questions }));

  assertEquals(result.quiz[0].answer, 2);
});

Deno.test("accepts a complete lesson without partial-result issues", () => {
  const result = parseLesson(response());

  assertEquals(result.partial, false);
  assertEquals(result.issues, []);
  assertEquals(result.flashcards.length, 8);
  assertEquals(result.quiz.length, 8);
  assertEquals(result.practiceTest.length, 5);
});

Deno.test("throws only when summary and usable recall/quiz content are absent", () => {
  assertThrows(
    () => parseLesson(response({
      summary: "",
      flashcards: flashcards(3),
      quiz: quiz(3),
      practiceTest: practiceTest(2),
    })),
    Error,
    "no usable lesson content",
  );
});

Deno.test("parses concept maps and validates skill tags against known concept IDs", () => {
  const result = parseLesson(response({
    concepts: [
      {
        id: "cell-structure",
        name: "Cell structure",
        description: "How cell parts support the cell's functions.",
        importance: 5,
        prerequisiteIds: [],
      },
    ],
    flashcards: [{
      question: "What does the nucleus do?",
      answer: "It stores genetic information and helps control cell activity.",
      conceptIds: ["cell-structure", "unknown-concept"],
      skill: "recall",
    }, ...flashcards(7)],
    quiz: [{
      question: "Apply your knowledge of cell structure.",
      options: ["A", "B", "C", "D"],
      answer: 0,
      explanation: "The nucleus contains genetic information.",
      conceptIds: ["cell-structure"],
      skill: "apply",
    }, ...quiz(7)],
    practiceTest: [{
      question: "Explain how cell structures support cell functions.",
      answer: "A strong answer connects each structure to its function.",
      conceptIds: ["cell-structure"],
      skill: "transfer",
    }, ...practiceTest(4)],
  }));

  assertEquals(result.concepts.length, 1);
  assertEquals(result.concepts[0].id, "cells::cell-structure");
  assertEquals(result.flashcards[0].conceptIds, ["cells::cell-structure"]);
  assertEquals(result.quiz[0].skill, "apply");
  assertEquals(result.practiceTest[0].skill, "transfer");
});
