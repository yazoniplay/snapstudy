import { recordWeakTopicAttempt } from "../../lib/weak-topic-mastery";

const question = {
  id: "biology::cell",
  topic: "Biology",
  question: "What is a cell?",
};

describe("recordWeakTopicAttempt", () => {
  test("records an answer without declaring the concept mastered", () => {
    const first = recordWeakTopicAttempt([], question, true, 100);
    const second = recordWeakTopicAttempt(first, question, true, 200);

    expect(second[0]).toMatchObject({
      attempts: 2,
      misses: 0,
      correctStreak: 2,
      mastered: false,
      lastReviewedAt: 200,
    });
  });

  test("a wrong answer is a diagnostic signal, not proof that knowledge is absent", () => {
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

  test("a single wrong answer never revokes separately established mastery", () => {
    const mastered = [{ ...question, attempts: 8, misses: 1, correctStreak: 3, mastered: true }];
    const result = recordWeakTopicAttempt(mastered, question, false, 300);

    expect(result[0].mastered).toBe(true);
  });
});
