import { ARCHETYPE_IDS, STATEMENTS, type ArchetypeId } from "@/content/interntype";

// Scoring for the intern-type quiz on /internships (pure logic, unit-tested).

// Where this phone keeps its intern type (browser only; read by the launch pad too).
export const INTERN_TYPE_KEY = "jva:intern-type";

export const NEUTRAL = 4; // answers run 1 (strongly agree) … 7 (strongly disagree)

export function isArchetypeId(value: unknown): value is ArchetypeId {
  return typeof value === "string" && (ARCHETYPE_IDS as readonly string[]).includes(value);
}

export function internTypeScores(answers: readonly number[]): Record<ArchetypeId, number> {
  const scores = Object.fromEntries(ARCHETYPE_IDS.map((id) => [id, 0])) as Record<ArchetypeId, number>;
  answers.forEach((answer, i) => {
    const statement = STATEMENTS[i];
    if (!statement || !Number.isInteger(answer) || answer < 1 || answer > 7) return;
    if (answer < NEUTRAL) statement.agree.forEach((id) => (scores[id] += NEUTRAL - answer));
    else if (answer > NEUTRAL) statement.disagree.forEach((id) => (scores[id] += answer - NEUTRAL));
  });
  return scores;
}

// The highest score wins. On a tie the type listed later in ARCHETYPE_IDS wins,
// the same rule as the original standalone quiz.
export function scoreInternType(answers: readonly number[]): ArchetypeId {
  const scores = internTypeScores(answers);
  return ARCHETYPE_IDS.reduce((best, id) => (scores[id] >= scores[best] ? id : best));
}
