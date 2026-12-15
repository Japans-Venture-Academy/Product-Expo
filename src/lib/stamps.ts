// The stamps on the badge page, and which ones an attendee has earned.
// Pure: Stamps.tsx shows them on the dashboard, and getMyWrap counts them for
// everyone (Exit Day Wrapped: "Full badge").

import { SCREENING_IDS } from "@/content/startups";

export type StampProgress = {
  screened: number; // screening questions answered
  /** screening questions on this attendee's card: 10, or 8 for a founder (not their own startup) */
  screeningTotal: number;
  recallBonus: number; // yen from closed recall rounds
  perfectRounds: number; // closed rounds with 3/3
  asked: number; // questions sent to founders
  invested: boolean;
  /** right screening answers once Deal Screening is closed, else null (not known yet) */
  screeningCorrect: number | null;
};

export type StampInfo = {
  id: "joined" | "screener" | "diligence" | "perfect" | "asked" | "invested" | "sharpeye";
  name: string;
  color: string;
  /** How to earn it, in one or two short sentences. */
  how: string;
  /** Where to go to earn it. */
  go: { href: string; label: string } | null;
  /** A bonus stamp: shown, but not needed for the full badge. */
  bonus?: boolean;
};

export type StampId = StampInfo["id"];

export const STAMPS: readonly StampInfo[] = [
  { id: "joined", name: "Joined", color: "#ff1a1a", how: "Join the Fund with the event code.", go: null },
  {
    id: "screener",
    name: "Screener",
    color: "#a46bff",
    how: `Before the first pitch, answer all ${SCREENING_IDS.length} questions in Deal Screening: pick what each startup does and guess its number. Founders skip their own startup.`,
    go: { href: "/guess", label: "Deal Screening" },
  },
  {
    id: "diligence",
    name: "Diligent",
    color: "#3fa9ff",
    how: "After each pitch a recall round opens for about a minute. Get at least one of its 3 questions right to earn bonus capital.",
    go: { href: "/guess", label: "Recall rounds" },
  },
  {
    id: "perfect",
    name: "Perfect DD",
    color: "#ffd84a",
    how: "Get all 3 questions right in one recall round (+¥200,000). Listen closely to the pitch!",
    go: { href: "/guess", label: "Recall rounds" },
  },
  {
    id: "asked",
    name: "Asked",
    color: "#ff4d6d",
    how: "While a team is on stage and Q&A is open, send the founders a question.",
    go: { href: "/pitch", label: "Pitch" },
  },
  {
    id: "invested",
    name: "Invested",
    color: "#2ecc71",
    how: "When the Term Sheet opens, place your whole fund and sign the term sheet.",
    go: { href: "/invest", label: "Term Sheet" },
  },
  // Bonus stamp (approved 2026-12-11): outside the full badge.
  {
    id: "sharpeye",
    name: "Sharp Eye",
    color: "#2de2c8",
    how: "Get every Deal Screening answer right (that also adds ¥200,000 to your fund).",
    go: { href: "/guess", label: "Deal Screening" },
    bonus: true,
  },
];

/** The stamps of the full badge (every stamp but the bonus ones). */
export const BADGE_STAMPS: readonly StampInfo[] = STAMPS.filter((s) => !s.bonus);

/** Screener: every Deal Screening question on my card answered, right or
 *  wrong (a founder's card has 8: not their own startup). The Deal Screening
 *  room (/guess) slams the same stamp onto its card. */
export const hasScreenerStamp = (screened: number, total: number) => screened >= total;

/** Which stamps this progress has earned (Joined: always). */
export function earnedStamps(p: StampProgress): Record<StampId, boolean> {
  return {
    joined: true,
    screener: hasScreenerStamp(p.screened, p.screeningTotal),
    diligence: p.recallBonus > 0,
    perfect: p.perfectRounds > 0,
    asked: p.asked > 0,
    invested: p.invested,
    sharpeye: p.screeningCorrect !== null && p.screeningCorrect >= p.screeningTotal,
  };
}

/** Full-badge stamps earned (bonus stamps don't count). */
export const countEarned = (p: StampProgress) => {
  const got = earnedStamps(p);
  return BADGE_STAMPS.filter((s) => got[s.id]).length;
};
