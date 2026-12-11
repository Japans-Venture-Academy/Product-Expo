import { INVEST_REASONS, type InvestReason } from "@/content/reasons";

export function isInvestReason(value: unknown): value is InvestReason {
  return INVEST_REASONS.some((r) => r.id === value);
}

export type ReasonSummary = {
  startupId: string;
  /** People with money in this startup right now. */
  backers: number;
  /** Of those, how many gave a reason. */
  answered: number;
  counts: Record<InvestReason, number>;
};

// Counts per startup and reason, for the admin panel. Counts only: no names
// or ids. A reason counts only while its author still has money in that
// startup (they can move the money after tagging it).
export function summarizeReasons(
  startupIds: readonly string[],
  investments: readonly { attendee_id: string; startup_id: string; amount: number }[],
  reasons: readonly { attendee_id: string; startup_id: string; reason: string }[],
): ReasonSummary[] {
  const backed = new Set(investments.filter((i) => i.amount > 0).map((i) => `${i.attendee_id}:${i.startup_id}`));
  return startupIds.map((startupId) => {
    const counts = Object.fromEntries(INVEST_REASONS.map((r) => [r.id, 0])) as Record<InvestReason, number>;
    let answered = 0;
    for (const r of reasons) {
      if (r.startup_id !== startupId || !backed.has(`${r.attendee_id}:${startupId}`) || !isInvestReason(r.reason)) continue;
      counts[r.reason] += 1;
      answered += 1;
    }
    const backers = investments.filter((i) => i.startup_id === startupId && i.amount > 0).length;
    return { startupId, backers, answered, counts };
  });
}
