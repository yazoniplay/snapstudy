import {
  addMasteryEvidence,
  evaluateConceptMastery,
  type MasteryEvidence,
  type MasterySkill,
} from "../../lib/knowledge-mastery";

const DAY = 24 * 60 * 60 * 1000;
const conceptId = "biology::photosynthesis";

function evidence(
  id: string,
  skill: MasterySkill,
  day: number,
  overrides: Partial<MasteryEvidence> = {},
): MasteryEvidence {
  return {
    id,
    conceptId,
    sessionId: "session-" + day + "-" + id,
    activityId: "activity-" + id,
    skill,
    outcome: "demonstrated",
    assistance: "none",
    confidence: 3,
    occurredAt: Date.UTC(2026, 0, day + 1),
    ...overrides,
  };
}

describe("concept knowledge mastery", () => {
  test("a single wrong answer does not label a concept as unknown or mastered", () => {
    const result = evaluateConceptMastery(conceptId, [
      evidence("miss-1", "recall", 0, { outcome: "missed" }),
    ]);

    expect(result.status).toBe("unassessed");
    expect(result.score).toBeNull();
    expect(result.possibleMisconception).toBe(false);
  });

  test("one wrong answer never subtracts demonstrated knowledge", () => {
    const known = [
      evidence("recall-1", "recall", 0),
      evidence("explain-1", "explain", 0),
      evidence("apply-1", "apply", 1),
      evidence("transfer-1", "transfer", 1),
    ];
    const before = evaluateConceptMastery(conceptId, known);
    const after = evaluateConceptMastery(conceptId, [
      ...known,
      evidence("miss-1", "recall", 2, { outcome: "missed" }),
    ]);

    expect(before.status).toBe("mastered");
    expect(after.status).toBe("mastered");
    expect(after.score).toBe(before.score);
    expect(after.demonstratedCount).toBe(before.demonstratedCount);
  });

  test("requires multiple skills, independent sessions, and multiple study days", () => {
    const sameDay = [
      evidence("recall-1", "recall", 0),
      evidence("recall-2", "recall", 0),
      evidence("recall-3", "recall", 0),
      evidence("recall-4", "recall", 0),
    ];
    expect(evaluateConceptMastery(conceptId, sameDay).status).not.toBe("mastered");

    const varied = [
      evidence("recall-1", "recall", 0),
      evidence("explain-1", "explain", 0),
      evidence("apply-1", "apply", 1),
      evidence("transfer-1", "transfer", 1),
    ];
    expect(evaluateConceptMastery(conceptId, varied).status).toBe("mastered");
  });

  test("hint-assisted and partial answers support learning but do not count as independent mastery proof", () => {
    const assisted = [
      evidence("recall-1", "recall", 0, { assistance: "hint" }),
      evidence("explain-1", "explain", 1, { outcome: "partial" }),
      evidence("apply-1", "apply", 2),
      evidence("transfer-1", "transfer", 3),
    ];
    const result = evaluateConceptMastery(conceptId, assisted);
    expect(result.status).not.toBe("mastered");
    expect(result.demonstratedCount).toBe(2);
  });

  test("detects a possible misconception only after confident misses across sessions", () => {
    const result = evaluateConceptMastery(conceptId, [
      evidence("miss-1", "recall", 0, { outcome: "missed", confidence: 4, sessionId: "a" }),
      evidence("miss-2", "apply", 1, { outcome: "missed", confidence: 3, sessionId: "b" }),
    ]);
    expect(result.possibleMisconception).toBe(true);
    expect(result.status).toBe("unassessed");
  });

  test("marks previously mastered knowledge as due for refresh without revoking mastery", () => {
    const known = [
      evidence("recall-1", "recall", 0),
      evidence("explain-1", "explain", 0),
      evidence("apply-1", "apply", 1),
      evidence("transfer-1", "transfer", 1),
    ];
    const result = evaluateConceptMastery(conceptId, known, Date.UTC(2026, 0, 20));
    expect(result.status).toBe("mastered");
    expect(result.reviewDue).toBe(true);
  });


  test("repeating the exact same prompt does not count as a new independent demonstration", () => {
    const repeated = [
      evidence("recall-1", "recall", 0, { activityId: "same-prompt", sessionId: "s1" }),
      evidence("recall-2", "recall", 1, { activityId: "same-prompt", sessionId: "s2" }),
      evidence("apply-1", "apply", 1, { activityId: "apply-prompt", sessionId: "s2" }),
      evidence("transfer-1", "transfer", 2, { activityId: "transfer-prompt", sessionId: "s3" }),
    ];
    const result = evaluateConceptMastery(conceptId, repeated);
    expect(result.demonstratedCount).toBe(3);
    expect(result.status).not.toBe("mastered");
  });

  test("sets shorter review intervals for early evidence and longer intervals as mastery grows", () => {
    const first = [evidence("first", "recall", 0)];
    const early = evaluateConceptMastery(conceptId, first, Date.UTC(2026, 0, 5));
    expect(early.status).toBe("familiar");
    expect(early.reviewIntervalDays).toBe(3);
    expect(early.reviewDue).toBe(true);

    const broad = [
      evidence("recall-1", "recall", 0),
      evidence("explain-1", "explain", 0),
      evidence("apply-1", "apply", 1),
      evidence("transfer-1", "transfer", 1),
    ];
    const mastered = evaluateConceptMastery(conceptId, broad, Date.UTC(2026, 0, 3));
    expect(mastered.status).toBe("mastered");
    expect(mastered.reviewIntervalDays).toBe(14);
    expect(mastered.reviewDue).toBe(false);
  });

  test("provides concrete next steps instead of presenting a quiz percentage as knowledge", () => {
    const result = evaluateConceptMastery(conceptId, [
      evidence("recall-1", "recall", 0),
    ]);
    expect(result.guidance).toContain("Demonstrate it through at least three different skills.");
    expect(result.guidance).toContain("Apply the idea to a new example or situation.");
    expect(result.guidance.length).toBeGreaterThan(0);
  });

  test("revisiting a repeated prompt refreshes its review date without adding mastery proof", () => {
    const original = evidence("original", "recall", 0, { activityId: "same" });
    const revisit = evidence("revisit", "recall", 10, {
      activityId: "same",
      sessionId: "later-session",
      occurredAt: Date.UTC(2026, 0, 11),
    });
    const result = evaluateConceptMastery(
      conceptId,
      [original, revisit],
      Date.UTC(2026, 0, 12),
    );
    expect(result.demonstratedCount).toBe(1);
    expect(result.lastDemonstratedAt).toBe(Date.UTC(2026, 0, 11));
    expect(result.reviewDue).toBe(false);
  });

  test("deduplicates evidence IDs and retains evidence for multiple concepts", () => {
    const first = evidence("same-id", "recall", 0);
    const records = addMasteryEvidence([], first);
    expect(addMasteryEvidence(records, first)).toEqual(records);
    const combined = addMasteryEvidence(records, { ...first, id: "other", conceptId: "math::fractions" });
    expect(combined).toHaveLength(2);
    expect(combined.map((item) => item.conceptId)).toEqual([conceptId, "math::fractions"]);
  });
});
