export type MasterySkill = "recall" | "explain" | "apply" | "transfer";
export type MasteryOutcome = "demonstrated" | "partial" | "missed";
export type MasteryAssistance = "none" | "hint" | "solution";

export type MasteryEvidence = {
  id: string;
  conceptId: string;
  sessionId: string;
  activityId: string;
  skill: MasterySkill;
  outcome: MasteryOutcome;
  assistance: MasteryAssistance;
  confidence: 1 | 2 | 3 | 4;
  occurredAt: number;
};

export type MasteryStatus = "unassessed" | "learning" | "familiar" | "strong" | "mastered";

export type ConceptMastery = {
  conceptId: string;
  status: MasteryStatus;
  score: number | null;
  evidenceCount: number;
  demonstratedCount: number;
  skillCoverage: MasterySkill[];
  sessionCount: number;
  studyDayCount: number;
  reviewDue: boolean;
  possibleMisconception: boolean;
  lastDemonstratedAt: number | null;
  reviewIntervalDays: number | null;
  nextReviewAt: number | null;
  guidance: string[];
};

const DAY_MS = 24 * 60 * 60 * 1000;
const SKILLS: MasterySkill[] = ["recall", "explain", "apply", "transfer"];

/**
 * Adds one observation without treating a wrong answer as proof of ignorance.
 * Evidence IDs make retries/idempotent saves safe.
 */
export function addMasteryEvidence(
  evidence: MasteryEvidence[],
  next: MasteryEvidence,
  maxEvidence = 500,
): MasteryEvidence[] {
  if (evidence.some((item) => item.id === next.id)) return evidence;
  return [...evidence, next]
    .sort((a, b) => a.occurredAt - b.occurredAt)
    .slice(-Math.max(1, maxEvidence));
}

function evidenceWeight(item: MasteryEvidence): number {
  if (item.outcome === "missed" || item.assistance === "solution") return 0;
  const outcomeWeight = item.outcome === "demonstrated" ? 1 : 0.5;
  const assistanceWeight = item.assistance === "hint" ? 0.65 : 1;
  return outcomeWeight * assistanceWeight;
}

/**
 * Mastery is demonstrated knowledge across different kinds of thinking,
 * not a quiz accuracy percentage. Misses are diagnostic signals only:
 * they never subtract previously demonstrated knowledge or revoke mastery.
 */
export function evaluateConceptMastery(
  conceptId: string,
  evidence: MasteryEvidence[],
  now = Date.now(),
): ConceptMastery {
  const relevant = evidence.filter((item) => item.conceptId === conceptId);
  const successfulByActivity = new Map<string, MasteryEvidence>();
  for (const item of relevant) {
    if (item.outcome === "missed" || item.assistance === "solution") continue;
    const key = item.activityId || item.id;
    const previous = successfulByActivity.get(key);
    if (!previous || evidenceWeight(item) > evidenceWeight(previous)) {
      successfulByActivity.set(key, item);
    }
  }
  // Repeating the exact same prompt on another day is useful revision, but
  // it is not a new independent demonstration of the concept.
  const successful = [...successfulByActivity.values()];
  const unassistedDemonstrations = successful.filter(
    (item) => item.outcome === "demonstrated" && item.assistance === "none",
  );

  const skillCoverage = SKILLS.filter((skill) =>
    unassistedDemonstrations.some((item) => item.skill === skill),
  );
  const sessionCount = new Set(unassistedDemonstrations.map((item) => item.sessionId)).size;
  const studyDayCount = new Set(
    unassistedDemonstrations.map((item) => new Date(item.occurredAt).toISOString().slice(0, 10)),
  ).size;

  const totalWeight = successful.reduce((sum, item) => sum + evidenceWeight(item), 0);
  const score = successful.length
    ? Math.round((totalWeight / successful.length) * 100)
    : null;
  const scoreValue = score ?? 0;
  const hasApplication = skillCoverage.includes("apply") || skillCoverage.includes("transfer");
  const hasRecallOrExplanation = skillCoverage.includes("recall") || skillCoverage.includes("explain");

  const mastered =
    unassistedDemonstrations.length >= 4 &&
    skillCoverage.length >= 3 &&
    hasApplication &&
    hasRecallOrExplanation &&
    sessionCount >= 2 &&
    studyDayCount >= 2 &&
    scoreValue >= 80;

  const strong = unassistedDemonstrations.length >= 2 && skillCoverage.length >= 2 && scoreValue >= 70;
  const status: MasteryStatus = mastered
    ? "mastered"
    : strong
      ? "strong"
      : successful.length >= 1
        ? "familiar"
        : relevant.some((item) => item.outcome === "partial" || item.assistance === "hint")
          ? "learning"
          : "unassessed";

  // A single mistake is not a weakness label. Repeated high-confidence misses
  // across separate sessions are a prompt to investigate a possible misconception.
  const confidentMissSessions = new Set(
    relevant
      .filter((item) => item.outcome === "missed" && item.confidence >= 3)
      .map((item) => item.sessionId),
  );
  const possibleMisconception = confidentMissSessions.size >= 2;

  // Repeating a known prompt cannot increase mastery evidence, but it does
  // count as a review and should move the next-review date forward.
  const lastDemonstratedAt = relevant
    .filter((item) => item.outcome === "demonstrated" && item.assistance === "none")
    .reduce<number | null>(
      (latest, item) => latest === null || item.occurredAt > latest ? item.occurredAt : latest,
      null,
    );
  // Shorter intervals while learning; longer intervals only after broader,
  // repeated demonstrations. A miss never shortens or resets this schedule.
  const reviewIntervalDays = lastDemonstratedAt === null ? null : ({ learning: 1, familiar: 3, strong: 7, mastered: 14, unassessed: 1 } as const)[status];
  const nextReviewAt = lastDemonstratedAt === null || reviewIntervalDays === null
    ? null
    : lastDemonstratedAt + reviewIntervalDays * DAY_MS;
  const guidance: string[] = [];
  if (unassistedDemonstrations.length < 4) guidance.push("Show the concept correctly in more than one activity.");
  if (skillCoverage.length < 3) guidance.push("Demonstrate it through at least three different skills.");
  if (!hasApplication) guidance.push("Apply the idea to a new example or situation.");
  if (!hasRecallOrExplanation) guidance.push("Recall it from memory or explain it in your own words.");
  if (sessionCount < 2) guidance.push("Show it again in a separate study session.");
  if (studyDayCount < 2) guidance.push("Return on another day to check that it has stuck.");
  if (guidance.length === 0) guidance.push("The concept has broad evidence across skills, sessions, and days.");

  return {
    conceptId,
    status,
    score,
    evidenceCount: relevant.length,
    demonstratedCount: unassistedDemonstrations.length,
    skillCoverage,
    sessionCount,
    studyDayCount,
    reviewDue: nextReviewAt !== null && now >= nextReviewAt,
    possibleMisconception,
    lastDemonstratedAt,
    reviewIntervalDays,
    nextReviewAt,
    guidance,
  };
}
