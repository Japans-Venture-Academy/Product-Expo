import type { Internship } from "@/content/internships";
import { SECTORS, type Sector } from "@/content/sectors";
import { GENERAL_STARTERS, ROLES, STARTERS_BY_ROLE, STARTERS_BY_SECTOR, type Role } from "@/content/starters";

// Matching content to people: internship recommendation and conversation
// starters. Pure functions.

// The internship with the most sector overlap; earlier entries win ties.
// null when nothing overlaps, so the UI can say so instead of guessing.
export function recommendInternship(
  sectors: readonly string[],
  internships: readonly Internship[],
): Internship | null {
  let best: Internship | null = null;
  let bestOverlap = 0;
  for (const internship of internships) {
    const n = internship.sectors.filter((s) => sectors.includes(s)).length;
    if (n > bestOverlap) {
      best = internship;
      bestOverlap = n;
    }
  }
  return best;
}

// Sectors shared by the most group members (ties in SECTORS order).
export function topSectors(members: readonly { sectors: readonly string[] }[], count: number): Sector[] {
  const tally = new Map<Sector, number>();
  for (const m of members) {
    for (const s of m.sectors) {
      if ((SECTORS as readonly string[]).includes(s)) tally.set(s as Sector, (tally.get(s as Sector) ?? 0) + 1);
    }
  }
  return [...SECTORS]
    .filter((s) => (tally.get(s) ?? 0) > 0)
    .sort((a, b) => (tally.get(b) ?? 0) - (tally.get(a) ?? 0))
    .slice(0, count);
}

// Starters for a group: one per top-2 shared sector, one for the group's most
// common role, then a general one. Deterministic, so every member of a group
// sees the same list.
export function pickStarters(members: readonly { sectors: readonly string[]; role: Role }[]): string[] {
  const starters: string[] = [];
  for (const sector of topSectors(members, 2)) starters.push(STARTERS_BY_SECTOR[sector][0]);

  const roleCounts = ROLES.map((role) => ({ role, n: members.filter((m) => m.role === role).length }));
  const topRole = roleCounts.reduce((a, b) => (b.n > a.n ? b : a));
  if (topRole.n > 0) starters.push(STARTERS_BY_ROLE[topRole.role][0]);

  starters.push(GENERAL_STARTERS[0]);
  return starters;
}

// "Meet your match": rank other people by what they share with you. One point
// per shared sector and per shared goal. The most in common comes first; ties
// keep the input order (A to Z from the database). Nobody is dropped, since a
// one-day event list is small enough to browse.
export type Matchable = { sectors: readonly string[]; lookingFor: readonly string[] };

export function rankMatches<T extends Matchable>(
  me: Matchable,
  others: readonly T[],
): (T & { sharedSectors: string[]; sharedGoals: string[]; score: number })[] {
  const scored = others.map((other, index) => {
    const sharedSectors = other.sectors.filter((s) => me.sectors.includes(s));
    const sharedGoals = other.lookingFor.filter((g) => me.lookingFor.includes(g));
    return { index, value: { ...other, sharedSectors, sharedGoals, score: sharedSectors.length + sharedGoals.length } };
  });
  scored.sort((a, b) => b.value.score - a.value.score || a.index - b.index);
  return scored.map((s) => s.value);
}
