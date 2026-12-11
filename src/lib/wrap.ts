// "Your Expo Wrapped" on Exit Day: a few Spotify-Wrapped-style facts about how
// this attendee played, each compared with the rest of the room.
// Pure: the server action reads the tables and passes plain data in. Every
// number that leaves here is about "me" or an aggregate over everyone; no
// other attendee's name, choice or amount.

import { INVEST_REASONS, type InvestReason } from "@/content/reasons";

import { BADGE_STAMPS, countEarned, earnedStamps, STAMPS, type StampId, type StampProgress } from "./stamps";

export type WrapFact = {
  id: "decisive" | "balanced" | "winner" | "contrarian" | "crowd" | "speed" | "early" | "asked";
  kicker: string; // small label above
  big: string; // the big number or word
  line: string; // one sentence
};

export type WrapInput = {
  me: string;
  /** attendee id → { startup id → yen } (only people who invested) */
  allocations: ReadonlyMap<string, Readonly<Record<string, number>>>;
  /** startups by total invested, most first: [id, name] */
  ranking: readonly { id: string; name: string }[];
  /** attendee id → when they finished Deal Screening (all picks made), ms */
  screenedAt: ReadonlyMap<string, number>;
  /** attendee id → when they joined, ms */
  joinedAt: ReadonlyMap<string, number>;
  /** how many questions each attendee asked (only askers) */
  asked: ReadonlyMap<string, number>;
};

/** % of `others` strictly below `mine` (0–100, whole number). Null with nobody to compare. */
export function percentBelow(mine: number, others: readonly number[]): number | null {
  if (others.length === 0) return null;
  return Math.round((others.filter((v) => v < mine).length / others.length) * 100);
}

/** Share of the fund in the biggest single bet, 0–1. */
export function topShare(alloc: Readonly<Record<string, number>>): number {
  const amounts = Object.values(alloc).filter((v) => v > 0);
  const total = amounts.reduce((a, b) => a + b, 0);
  return total > 0 ? Math.max(...amounts) / total : 0;
}

/** The startup with my biggest bet (ties: the one ranked higher overall). */
export function topPick(alloc: Readonly<Record<string, number>>, ranking: WrapInput["ranking"]): string | null {
  let best: string | null = null;
  for (const { id } of ranking) if ((alloc[id] ?? 0) > 0 && (best === null || alloc[id] > alloc[best])) best = id;
  return best;
}

const others = <T>(map: ReadonlyMap<string, T>, me: string) => [...map].filter(([id]) => id !== me).map(([, v]) => v);

export function computeWrap(input: WrapInput): WrapFact[] {
  const { me, allocations, ranking } = input;
  const facts: WrapFact[] = [];
  const mine = allocations.get(me);

  if (mine && ranking.length > 0) {
    // 1. decisive vs balanced: how much went into one bet
    const share = topShare(mine);
    const otherShares = others(allocations, me).map(topShare);
    const pick = topPick(mine, ranking);
    const pickName = ranking.find((r) => r.id === pick)?.name ?? "";
    const more = percentBelow(share, otherShares);
    const less = otherShares.length ? Math.round((otherShares.filter((v) => v > share).length / otherShares.length) * 100) : null;
    if (more !== null && more >= 50)
      facts.push({ id: "decisive", kicker: "Conviction", big: `${more}%`, line: `You put ${Math.round(share * 100)}% of your fund into ${pickName}. More decisive than ${more}% of investors.` });
    else if (less !== null)
      facts.push({ id: "balanced", kicker: "Diversified", big: `${less}%`, line: `You spread your bets wider than ${less}% of investors. Your biggest bet was ${Math.round(share * 100)}% of your fund.` });

    // 2. the winner, or the contrarian bet
    const winner = ranking[0];
    const last = ranking[ranking.length - 1];
    const backers = [...allocations.values()].filter((a) => (a[winner.id] ?? 0) > 0).length;
    const backedPct = Math.round((backers / allocations.size) * 100);
    if ((mine[winner.id] ?? 0) > 0)
      facts.push({ id: "winner", kicker: "Picked the winner", big: winner.name, line: `You backed the Audience Award winner, like ${backedPct}% of the room.` });
    else if (pick === last.id && ranking.length > 1) {
      const samePick = [...allocations.values()].filter((a) => topPick(a, ranking) === last.id).length;
      facts.push({
        id: "contrarian",
        kicker: "Contrarian",
        big: last.name,
        line: `Your top pick finished last in the room. Only ${Math.round((samePick / allocations.size) * 100)}% made it their top pick too.`,
      });
    }

    // 3. how many people share my top pick
    if (pick) {
      const same = [...allocations.values()].filter((a) => topPick(a, ranking) === pick).length;
      const pct = Math.round((same / allocations.size) * 100);
      facts.push({
        id: "crowd",
        kicker: pct >= 40 ? "With the crowd" : "Your own call",
        big: `${pct}%`,
        line: `of investors made ${pickName} their top pick, like you.`,
      });
    }
  }

  // 4. screening speed
  const myScreen = input.screenedAt.get(me);
  if (myScreen !== undefined) {
    const slower = others(input.screenedAt, me).filter((t) => t > myScreen).length;
    const total = input.screenedAt.size - 1;
    if (total > 0) {
      const pct = Math.round((slower / total) * 100);
      if (pct >= 50) facts.push({ id: "speed", kicker: "Fast mover", big: `${pct}%`, line: `You finished Deal Screening faster than ${pct}% of the room.` });
    }
  }

  // 5. early bird
  const myJoin = input.joinedAt.get(me);
  if (myJoin !== undefined && input.joinedAt.size > 1) {
    const later = others(input.joinedAt, me).filter((t) => t > myJoin).length;
    const pct = Math.round((later / (input.joinedAt.size - 1)) * 100);
    if (pct >= 50) facts.push({ id: "early", kicker: "Early bird", big: `${pct}%`, line: `You joined the fund before ${pct}% of the room.` });
  }

  // 6. asked a founder
  const myQuestions = input.asked.get(me) ?? 0;
  if (myQuestions > 0) {
    const askers = input.asked.size;
    const pct = Math.round((askers / Math.max(1, input.joinedAt.size)) * 100);
    facts.push({
      id: "asked",
      kicker: "Curious mind",
      big: String(myQuestions),
      line: `${myQuestions === 1 ? "question" : "questions"} to the founders. ${pct < 50 ? "Only" : "Along with"} ${pct}% of the room asked one.`,
    });
  }

  return facts;
}

/* ---------- your investor type, like a listening personality ---------- */

export type Persona = {
  id: "sniper" | "index" | "strategist";
  title: string;
  line: string;
  /** from my one-tap reasons (the one I picked most), if I gave any */
  trait: string | null;
};

const TRAITS: Record<InvestReason, string> = {
  team: "You back people.",
  market: "You chase big markets.",
  product: "You fall for great products.",
  traction: "You follow the numbers.",
  impact: "You invest for impact.",
};

/** My investor type from how I split my fund, plus the reason I gave most. */
export function investorPersona(
  alloc: Readonly<Record<string, number>>,
  ranking: WrapInput["ranking"],
  reasons: readonly InvestReason[] = [],
): Persona | null {
  const backed = Object.values(alloc).filter((v) => v > 0).length;
  const pick = topPick(alloc, ranking);
  if (!pick) return null;
  const name = (id: string) => ranking.find((r) => r.id === id)?.name ?? "";
  const share = Math.round(topShare(alloc) * 100);
  // the reason I picked most; ties go to the order of INVEST_REASONS
  const counts = new Map<InvestReason, number>();
  for (const r of reasons) counts.set(r, (counts.get(r) ?? 0) + 1);
  const top = INVEST_REASONS.map((r) => r.id).reduce<InvestReason | null>((best, id) => ((counts.get(id) ?? 0) > (best ? (counts.get(best) ?? 0) : 0) ? id : best), null);
  const trait = top ? TRAITS[top] : null;

  if (share >= 70) return { id: "sniper", title: "The Sniper", line: `${share}% of your fund on ${name(pick)}. One shot, full conviction.`, trait };
  if (backed >= 3 && share <= 40)
    return { id: "index", title: "The Index Fund", line: `${backed} startups and no bet above ${share}%. Nobody gets left behind.`, trait };
  const hedge = ranking.filter((r) => r.id !== pick && (alloc[r.id] ?? 0) > 0).map((r) => r.name);
  return {
    id: "strategist",
    title: "The Strategist",
    line: `A big bet on ${name(pick)}${hedge.length ? `, a hedge on ${hedge.join(" and ")}` : ""}.`,
    trait,
  };
}

/* ---------- stamps: the full badge ---------- */

export type StampSummary = {
  earned: StampId[];
  /** % of the room (everyone who joined) with every stamp */
  fullPct: number;
};

export function stampSummary(mine: StampProgress, everyone: readonly StampProgress[]): StampSummary {
  const got = earnedStamps(mine);
  const full = everyone.filter((p) => countEarned(p) === BADGE_STAMPS.length).length;
  return {
    earned: STAMPS.map((s) => s.id).filter((id) => got[id]),
    fullPct: everyone.length ? Math.round((full / everyone.length) * 100) : 0,
  };
}
