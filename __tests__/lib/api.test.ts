jest.mock("../../lib/supabase", () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
  },
}));

import { analyzeNotes, analyzeNotesText, evaluateWrittenAnswer, translateStudyResult, type StudyResult } from "../../lib/api";
import { supabase } from "../../lib/supabase";

const invoke = jest.spyOn(supabase.functions, "invoke");

const validStudy: StudyResult = {
  topic: "Cells",
  sourceLanguage: "en",
  summary: "- Cells are the basic unit of life.",
  flashcards: [{ question: "What is a cell?", answer: "The basic unit of life." }],
  quiz: [{ question: "Cell?", options: ["A", "B", "C", "D"], answer: 0, explanation: "A is correct." }],
  practiceTest: [{ question: "Explain cells.", answer: "Cells are basic units of life." }],
};

describe("study API request validation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    invoke.mockResolvedValue({ data: validStudy, error: null });
  });

  test("rejects image requests without a usable image", async () => {
    await expect(analyzeNotes({ base64: "", mimeType: "image/jpeg" }))
      .rejects.toThrow("Choose at least one clear photo");
    expect(invoke).not.toHaveBeenCalled();
  });

  test("filters invalid images and sends all remaining images", async () => {
    await analyzeNotes([
      { base64: "first", mimeType: "image/png" },
      { base64: "", mimeType: "image/jpeg" },
      { base64: "second", mimeType: "image/jpeg" },
    ], "sv");

    expect(invoke).toHaveBeenCalledWith("analyze-notes", {
      body: {
        images: [
          { imageBase64: "first", mimeType: "image/png" },
          { imageBase64: "second", mimeType: "image/jpeg" },
        ],
        imageBase64: "first",
        mimeType: "image/png",
        outputLanguage: "sv",
        action: "analyze",
      },
    });
  });

  test("validates and trims pasted notes", async () => {
    await expect(analyzeNotesText("too short")).rejects.toThrow("20 characters or more");

    await analyzeNotesText("  These are sufficiently long study notes.  ", "en");
    expect(invoke).toHaveBeenCalledWith("analyze-notes", {
      body: {
        notesText: "These are sufficiently long study notes.",
        outputLanguage: "en",
        action: "analyze",
      },
    });
  });

  test("sends translation requests without changing the source result", async () => {
    await translateStudyResult(validStudy, "ar");

    expect(invoke).toHaveBeenCalledWith("analyze-notes", {
      body: { studyResult: validStudy, language: "ar", action: "translate" },
    });
  });

  test("rejects incomplete provider responses", async () => {
    invoke.mockResolvedValue({ data: { topic: "Incomplete" }, error: null });

    await expect(analyzeNotesText("These are sufficiently long study notes."))
      .rejects.toThrow("incomplete study session");
  });
});


describe("written answer evaluation API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("sends trimmed student work and parses a fully correct evaluation", async () => {
    invoke.mockResolvedValue({
      data: {
        message: JSON.stringify({
          score: 3,
          feedback: "Correct: your wording describes the same process.",
          strengths: ["Identifies the key process"],
          missing: [],
        }),
      },
      error: null,
    });

    const result = await evaluateWrittenAnswer({
      question: "  Explain photosynthesis. ",
      referenceAnswer: "Plants use light energy to convert water and carbon dioxide into glucose and oxygen.",
      studentAnswer: "  Plants use sunlight to turn water and carbon dioxide into sugar, releasing oxygen. ",
      language: "en",
    });

    expect(invoke).toHaveBeenCalledWith("study-chat", {
      body: {
        feature: "written_evaluation",
        messages: [{ role: "user", content: "Evaluate this student's response using the supplied question and reference answer." }],
        context: {
          question: "Explain photosynthesis.",
          referenceAnswer: "Plants use light energy to convert water and carbon dioxide into glucose and oxygen.",
          studentAnswer: "Plants use sunlight to turn water and carbon dioxide into sugar, releasing oxygen.",
          language: "en",
        },
      },
    });
    expect(result).toEqual({
      score: 3,
      verdict: "correct",
      feedback: "Correct: your wording describes the same process.",
      strengths: ["Identifies the key process"],
      missing: [],
    });
  });

  test("preserves partial feedback and normalizes a fenced JSON response", async () => {
    invoke.mockResolvedValue({
      data: {
        message: ' ```json\n{"score":2,"feedback":"Mostly right; add the role of light.","strengths":["Names the inputs"],"missing":["Role of light"]}\n``` ',
      },
      error: null,
    });

    const result = await evaluateWrittenAnswer({
      question: "Explain photosynthesis",
      referenceAnswer: "Plants use light energy to make glucose from water and carbon dioxide.",
      studentAnswer: "Plants use water and carbon dioxide to make glucose.",
    });

    expect(result.score).toBe(2);
    expect(result.verdict).toBe("partial");
    expect(result.missing).toEqual(["Role of light"]);
  });

  test("rejects empty or oversized answers before invoking the function", async () => {
    await expect(evaluateWrittenAnswer({
      question: "Question",
      referenceAnswer: "Reference answer",
      studentAnswer: "  ",
    })).rejects.toThrow("question, reference answer, and response are required");

    await expect(evaluateWrittenAnswer({
      question: "Question",
      referenceAnswer: "Reference answer",
      studentAnswer: "x".repeat(5001),
    })).rejects.toThrow("under 1,200 characters");

    expect(invoke).not.toHaveBeenCalled();
  });

  test("rejects malformed or out-of-range model evaluations", async () => {
    invoke.mockResolvedValue({ data: { message: '{"score":9,"feedback":"bad","strengths":[],"missing":[]}' }, error: null });
    await expect(evaluateWrittenAnswer({
      question: "Question",
      referenceAnswer: "Reference answer",
      studentAnswer: "A student response",
    })).rejects.toThrow("incomplete result");

    invoke.mockResolvedValue({ data: { message: "not json" }, error: null });
    await expect(evaluateWrittenAnswer({
      question: "Question",
      referenceAnswer: "Reference answer",
      studentAnswer: "A student response",
    })).rejects.toThrow("invalid result");
  });

  test("surfaces Supabase function errors without pretending an answer was graded", async () => {
    invoke.mockResolvedValue({ data: null, error: { message: "AI temporarily unavailable" } });
    await expect(evaluateWrittenAnswer({
      question: "Question",
      referenceAnswer: "Reference answer",
      studentAnswer: "A student response",
    })).rejects.toThrow("AI temporarily unavailable");
  });
});
