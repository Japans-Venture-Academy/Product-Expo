// Quiz scoring and investing ranking. Pure functions: no database, no clock.

export type GuessRow = {
  startupId: string;
  optionIndex: number;
  updatedAt: string; // ISO timestamp set by the database
};

export type QuizEntrant = {
  attendeeId: string;
  name: string;
  createdAt: string; // ISO timestamp of registration
  guesses: readonly GuessRow[];
};

export type QuizRanking = {
  attendeeId: string;
  name: string;
  score: number;
  rank: number; // 1-based position after tie-breaks; no two entrants share a rank
};

// 1 point per correct answer; missing answers score 0.
export function scoreGuesses(
  guesses: readonly Pick<GuessRow, "startupId" | "optionIndex">[],
  answers: Readonly<Record<string, number>>,
): number {
  return guesses.filter((g) => answers[g.startupId] === g.optionIndex).length;
}

function lastGuessAt(guesses: readonly GuessRow[]): number {
  if (guesses.length === 0) return Number.POSITIVE_INFINITY;
  return Math.max(...guesses.map((g) => Date.parse(g.updatedAt)));
}

// Highest score first. Ties: whoever finished answering earliest (latest
// updated_at among their guesses), then whoever registered first.
export function rankQuiz(
  entrants: readonly QuizEntrant[],
  answers: Readonly<Record<string, number>>,
): QuizRanking[] {
  return entrants
    .map((e) => ({
      entrant: e,
      score: scoreGuesses(e.guesses, answers),
      finishedAt: lastGuessAt(e.guesses),
      registeredAt: Date.parse(e.createdAt),
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.finishedAt - b.finishedAt ||
        a.registeredAt - b.registeredAt ||
        a.entrant.attendeeId.localeCompare(b.entrant.attendeeId),
    )
    .map((row, i) => ({
      attendeeId: row.entrant.attendeeId,
      name: row.entrant.name,
      score: row.score,
      rank: i + 1,
    }));
}

export type StartupTotal = { startupId: string; total: number; investorCount: number };

// Every startup appears, including those nobody invested in. Most yen first;
// ties broken by investor count, then by the order in the startup list.
export function rankStartups(
  startupIds: readonly string[],
  totals: readonly StartupTotal[],
): StartupTotal[] {
  const byId = new Map(totals.map((t) => [t.startupId, t]));
  return startupIds
    .map((id, order) => ({ order, row: byId.get(id) ?? { startupId: id, total: 0, investorCount: 0 } }))
    .sort((a, b) => b.row.total - a.row.total || b.row.investorCount - a.row.investorCount || a.order - b.order)
    .map(({ row }) => row);
}
