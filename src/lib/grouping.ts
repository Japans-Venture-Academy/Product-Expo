import { TARGET_GROUP_SIZE } from "./constants";

// Interest-group formation (plan "Groups", R7/D19). Pure functions.

export type GroupMember = { id: string; sectors: readonly string[] };

export const GROUP_COLORS = [
  { name: "Red", hex: "#ef4444" },
  { name: "Blue", hex: "#3b82f6" },
  { name: "Green", hex: "#22c55e" },
  { name: "Orange", hex: "#f97316" },
  { name: "Purple", hex: "#a855f7" },
  { name: "Teal", hex: "#14b8a6" },
  { name: "Pink", hex: "#ec4899" },
  { name: "Yellow", hex: "#eab308" },
  { name: "Indigo", hex: "#6366f1" },
  { name: "Lime", hex: "#84cc16" },
  { name: "Cyan", hex: "#06b6d4" },
  { name: "Brown", hex: "#a16207" },
] as const;

export function groupColor(index: number): { name: string; hex: string } {
  const color = GROUP_COLORS[index % GROUP_COLORS.length];
  const round = Math.floor(index / GROUP_COLORS.length);
  return round === 0 ? color : { name: `${color.name} ${round + 1}`, hex: color.hex };
}

export function groupCount(memberCount: number): number {
  return memberCount === 0 ? 0 : Math.ceil(memberCount / TARGET_GROUP_SIZE);
}

// Capacities that differ by at most 1, e.g. 45 members in 3 groups → 15/15/15,
// 41 in 3 → 14/14/13.
export function groupCapacities(memberCount: number, k: number): number[] {
  const base = Math.floor(memberCount / k);
  const extra = memberCount % k;
  return Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0));
}

type GroupTally = { size: number; sectorCounts: Map<string, number> };

function overlap(member: GroupMember, group: GroupTally): number {
  return member.sectors.reduce((sum, s) => sum + (group.sectorCounts.get(s) ?? 0), 0);
}

function add(member: GroupMember, group: GroupTally): void {
  group.size += 1;
  for (const s of member.sectors) group.sectorCounts.set(s, (group.sectorCounts.get(s) ?? 0) + 1);
}

// Greedy assignment: members with more sectors go first (they are the hardest
// to place well); each joins the group with spare capacity whose members share
// the most sectors with them, preferring the emptier group on ties.
// Returns attendee id → group index.
export function formGroups(members: readonly GroupMember[]): Map<string, number> {
  const k = groupCount(members.length);
  const capacities = groupCapacities(members.length, k);
  const groups: GroupTally[] = capacities.map(() => ({ size: 0, sectorCounts: new Map() }));
  const order = [...members].sort((a, b) => b.sectors.length - a.sectors.length || a.id.localeCompare(b.id));
  const result = new Map<string, number>();

  for (const member of order) {
    let best = -1;
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].size >= capacities[i]) continue;
      if (best === -1) {
        best = i;
        continue;
      }
      const diff = overlap(member, groups[i]) - overlap(member, groups[best]);
      if (diff > 0 || (diff === 0 && groups[i].size < groups[best].size)) best = i;
    }
    add(member, groups[best]);
    result.set(member.id, best);
  }
  return result;
}

// Late registrant after groups were formed: join one of the least-full groups,
// choosing the best sector overlap among them (R7/D19).
export function placeLateMember(
  member: GroupMember,
  existing: readonly { groupIndex: number; sectors: readonly string[] }[],
  k: number,
): number {
  const groups: GroupTally[] = Array.from({ length: k }, () => ({ size: 0, sectorCounts: new Map() }));
  for (const m of existing) add({ id: "", sectors: m.sectors }, groups[m.groupIndex]);
  const minSize = Math.min(...groups.map((g) => g.size));
  let best = -1;
  for (let i = 0; i < k; i++) {
    if (groups[i].size !== minSize) continue;
    if (best === -1 || overlap(member, groups[i]) > overlap(member, groups[best])) best = i;
  }
  return best;
}
