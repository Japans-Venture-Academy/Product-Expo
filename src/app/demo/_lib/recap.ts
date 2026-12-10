import { STARTUPS, type StartupId } from "@/content/startups";

import { REASONS, ROOM, ROOM_REASONS, type Reason } from "./data";
import { reactionOf, type DemoState } from "./store";

// DEMO ONLY: numbers for Exit Day and the Expo Replay, from the demo state.

export const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** What this phone sent in the final round (nothing if it never pressed Invest). */
export function myPortfolio(s: DemoState) {
  const rows = STARTUPS.map((st) => ({
    startup: st,
    amount: s.submitted?.[st.id] ?? 0,
    reasons: reactionOf(s, st.id).reasons,
  })).filter((r) => r.amount > 0);
  rows.sort((a, b) => b.amount - a.amount);
  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  return { rows, total };
}

/** The room's made-up totals plus this phone's real ones. */
export function ranking(s: DemoState) {
  return STARTUPS.map((st) => {
    const mine = s.submitted?.[st.id] ?? 0;
    return { startup: st, total: ROOM[st.id].total + mine, backers: ROOM[st.id].backers + (mine > 0 ? 1 : 0) };
  }).sort((a, b) => b.total - a.total);
}

/** Top reasons the room gave each team, as % of the team's backers. */
export function reasonsFor(s: DemoState, id: StartupId) {
  const counts: Partial<Record<Reason, number>> = { ...ROOM_REASONS[id] };
  if ((s.submitted?.[id] ?? 0) > 0) for (const r of reactionOf(s, id).reasons) counts[r] = (counts[r] ?? 0) + 1;
  const backers = ROOM[id].backers + ((s.submitted?.[id] ?? 0) > 0 ? 1 : 0);
  return REASONS.map((r) => ({ reason: r, share: pct(counts[r] ?? 0, backers) }))
    .filter((r) => r.share > 0)
    .sort((a, b) => b.share - a.share)
    .slice(0, 3);
}

/** A playful label, always with the rule that produced it. */
export function investorStyle(amounts: number[], budget: number): { name: string; why: string } {
  const invested = amounts.filter((a) => a > 0);
  const total = invested.reduce((a, b) => a + b, 0);
  if (total === 0) return { name: "Watcher", why: "You kept your whole fund tonight." };
  const top = Math.max(...invested);
  const kept = budget - total;
  if (pct(kept, budget) >= 30) return { name: "Careful allocator", why: `You kept ${pct(kept, budget)}% of your fund (Careful = kept 30% or more).` };
  if (pct(top, budget) >= 60) return { name: "Focused investor", why: `Your top pick got ${pct(top, budget)}% of your fund (Focused = 60% or more in one team).` };
  if (invested.length === STARTUPS.length)
    return { name: "Diversified explorer", why: `You backed all ${STARTUPS.length} teams, none with more than ${pct(top, budget)}%.` };
  return { name: "Balanced backer", why: `You split your fund across ${invested.length} teams; your biggest bet was ${pct(top, budget)}%.` };
}
