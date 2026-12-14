import {
  recordWeakTopicAttempt,
  REVIEWS_REQUIRED_FOR_MASTERY,
} from "../../lib/weak-topic-mastery";

const DAY = 24 * 60 * 60 * 1000;
const question = {
  id: "biology::cell",
  topic: "Biology",
  question: "What is a cell?",
};

describe("recordWeakTopicAttempt", () => {
  test("creates a learning record and schedules the first spaced review", () => {
    const result = recordWeakTopicAttempt([], question, true, 100);

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      ...question,
      attempts: 1,
      misses: 0,
      correctStreak: 1,
      mastered: false,
      lastReviewedAt: 100,
      masteryStartedAt: 100,
      nextReviewAt: 100 + DAY,
    });
  });

  test("does not grant mastery for repeated correct answers in one sitting", () => {
    let result = recordWeakTopicAttempt([], question, true, 100);
    result = recordWeakTopicAttempt(result, question, true, 200);
    result = recordWeakTopicAttempt(result, question, true, 300);

    expect(result[0].correctStreak).toBe(1);
    expect(result[0].mastered).toBe(false);
    expect(result[0].nextReviewAt).toBe(100 + DAY);
  });

  test("requires four correct reviews separated by scheduled intervals", () => {
    let result = recordWeakTopicAttempt([], question, true, 100);
    let now = 100;

    for (let streak = 2; streak <= REVIEWS_REQUIRED_FOR_MASTERY; streak += 1) {
      now = result[0].nextReviewAt!;
      result = recordWeakTopicAttempt(result, question, true, now);
      expect(result[0].correctStreak).toBe(streak);
      expect(result[0].mastered).toBe(streak >= REVIEWS_REQUIRED_FOR_MASTERY);
    }

    expect(result[0].mastered).toBe(true);
    expect(result[0].attempts).toBe(REVIEWS_REQUIRED_FOR_MASTERY);
  });

  test("a wrong answer resets mastery progress and schedules a retry", () => {
    let result = recordWeakTopicAttempt([], question, true, 100);
    result = recordWeakTopicAttempt(result, question, false, 100 + DAY);

    expect(result[0]).toMatchObject({
      attempts: 2,
      misses: 1,
      correctStreak: 0,
      mastered: false,
      lastMissedAt: 100 + DAY,
      nextReviewAt: 100 + 2 * DAY,
    });
  });

  test("restarts legacy two-answer mastery records under spaced recall", () => {
    const legacy = [{
      ...question,
      attempts: 2,
      misses: 0,
      correctStreak: 2,
      mastered: true,
      lastReviewedAt: 100,
    }];
    const result = recordWeakTopicAttempt(legacy, question, true, 200);

    expect(result[0].correctStreak).toBe(1);
    expect(result[0].mastered).toBe(false);
    expect(result[0].masteryStartedAt).toBe(200);
  });
});
