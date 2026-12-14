export type WeakTopicRecord = {
  id: string;
  topic: string;
  question: string;
  correctStreak?: number;
  attempts?: number;
  misses?: number;
  mastered?: boolean;
  lastReviewedAt?: number;
  lastMissedAt?: number;
  masteryStartedAt?: number;
  nextReviewAt?: number;
  [key: string]: unknown;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const REVIEW_INTERVAL_DAYS = [1, 3, 7, 14, 30] as const;
export const REVIEWS_REQUIRED_FOR_MASTERY = 4;

/**
 * Updates a difficult question using spaced recall rather than raw repetition.
 *
 * A correct answer only advances mastery when the scheduled review is due.
 * This prevents a student from marking something mastered by answering it
 * several times in one sitting. A wrong answer returns it to the learning
 * queue and schedules another attempt for the following day.
 */
export function recordWeakTopicAttempt(
  records: WeakTopicRecord[],
  item: WeakTopicRecord,
  correct: boolean,
  now = Date.now(),
): WeakTopicRecord[] {
  const index = records.findIndex((record) => record.id === item.id);
  const previous: WeakTopicRecord = index >= 0
    ? records[index]
    : {
        id: item.id,
        topic: item.topic,
        question: item.question,
        correctStreak: 0,
        attempts: 0,
        misses: 0,
        mastered: false,
      };

  // Legacy records used a two-answer mastery rule. Do not trust their streak:
  // start collecting spaced-recall evidence under the new rule.
  const hasNewMasteryEvidence = typeof previous.masteryStartedAt === "number";
  const previousStreak = hasNewMasteryEvidence
    ? Math.max(0, previous.correctStreak || 0)
    : 0;
  const isDue = typeof previous.nextReviewAt !== "number" || now >= previous.nextReviewAt;

  let correctStreak = previousStreak;
  let masteryStartedAt = previous.masteryStartedAt;
  let nextReviewAt = previous.nextReviewAt;
  let mastered = false;

  if (!correct) {
    correctStreak = 0;
    masteryStartedAt = undefined;
    nextReviewAt = now + DAY_MS;
  } else if (isDue) {
    correctStreak = previousStreak + 1;
    masteryStartedAt = masteryStartedAt ?? now;
    const intervalDays = REVIEW_INTERVAL_DAYS[
      Math.min(correctStreak, REVIEW_INTERVAL_DAYS.length) - 1
    ];
    nextReviewAt = now + intervalDays * DAY_MS;
    mastered = correctStreak >= REVIEWS_REQUIRED_FOR_MASTERY;
  } else {
    // An early correct answer is encouraging, but it is not spaced-recall
    // evidence and must not move the next scheduled review forward.
    mastered = previous.mastered === true && previousStreak >= REVIEWS_REQUIRED_FOR_MASTERY;
  }

  const next: WeakTopicRecord = {
    ...previous,
    ...item,
    attempts: (previous.attempts || 0) + 1,
    misses: (previous.misses || 0) + (correct ? 0 : 1),
    correctStreak,
    mastered,
    masteryStartedAt,
    nextReviewAt,
    lastReviewedAt: now,
    lastMissedAt: correct ? previous.lastMissedAt : now,
  };

  if (index >= 0) {
    return records.map((record, i) => (i === index ? next : record));
  }
  return [next, ...records];
}
