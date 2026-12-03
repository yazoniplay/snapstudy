jest.mock("../../lib/cloud-study-data", () => ({
  loadStudyData: jest.fn(),
  saveStudyData: jest.fn(),
}));

import {
  deleteAIStudyActivity,
  saveAIStudyActivity,
  updateAIStudyActivity,
} from "../../lib/ai-study-activities";
import {
  loadStudyData,
  saveStudyData,
} from "../../lib/cloud-study-data";

const loadMock = jest.mocked(loadStudyData);
const saveMock = jest.mocked(saveStudyData);

describe("AI study activity persistence", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    loadMock.mockResolvedValue([]);
    saveMock.mockResolvedValue(undefined);
  });

  test("saves a new activity and applies a type-based fallback title", async () => {
    const activity = await saveAIStudyActivity("quiz", { questions: [] });

    expect(activity.type).toBe("quiz");
    expect(activity.title).toBe("AI Quiz");
    expect(activity.completed).toBe(false);
    expect(saveMock).toHaveBeenCalledWith(
      "snapstudy:ai-study-activities",
      [activity],
    );
  });

  test("deletes only the activity with the requested ID", async () => {
    const existing = [
      { id: "keep", type: "guide" as const, title: "Keep", createdAt: 1, data: {} },
      { id: "remove", type: "quiz" as const, title: "Remove", createdAt: 2, data: {} },
    ];
    loadMock.mockResolvedValue(existing);

    await deleteAIStudyActivity("remove");

    expect(saveMock).toHaveBeenCalledWith(
      "snapstudy:ai-study-activities",
      [existing[0]],
    );
  });

  test("updates the matching activity without changing other activities", async () => {
    const existing = [
      { id: "first", type: "guide" as const, title: "Old", createdAt: 1, data: {} },
      { id: "second", type: "quiz" as const, title: "Other", createdAt: 2, data: {} },
    ];
    loadMock.mockResolvedValue(existing);

    await updateAIStudyActivity("first", { title: "Updated" });

    expect(saveMock).toHaveBeenCalledWith(
      "snapstudy:ai-study-activities",
      [{ ...existing[0], title: "Updated" }, existing[1]],
    );
  });
});
