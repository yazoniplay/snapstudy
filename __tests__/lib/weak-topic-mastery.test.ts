import { recordWeakTopicAttempt } from "../../lib/weak-topic-mastery";

const question = {
  id: "biology::cell",
  topic: "Biology",
  question: "What is a cell?",
};

describe("recordWeakTopicAttempt", () => {
  test("creates a record for the first attempt", () => {
    const result = recordWeakTopicAttempt([], question, true, 100);

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      ...question,
      attempts: 1,
      misses: 0,
      correctStreak: 1,
      mastered: false,
      lastReviewedAt: 100,
    });
  });

  test("marks a topic mastered after two consecutive correct answers", () => {
    const first = recordWeakTopicAttempt([], question, true, 100);
    const second = recordWeakTopicAttempt(first, question, true, 200);

    expect(second[0]).toMatchObject({
      attempts: 2,
      correctStreak: 2,
      mastered: true,
      lastReviewedAt: 200,
    });
  });

  test("a wrong answer resets the streak and increments misses", () => {
    const first = recordWeakTopicAttempt([], question, true, 100);
    const second = recordWeakTopicAttempt(first, question, false, 200);

    expect(second[0]).toMatchObject({
      attempts: 2,
      misses: 1,
      correctStreak: 0,
      mastered: false,
      lastMissedAt: 200,
    });
  });
});
