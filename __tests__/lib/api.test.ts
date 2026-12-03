jest.mock("../../lib/supabase", () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
  },
}));

import { analyzeNotes, analyzeNotesText, translateStudyResult, type StudyResult } from "../../lib/api";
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
