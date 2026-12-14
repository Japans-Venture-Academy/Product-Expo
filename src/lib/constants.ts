// Rules shared by server actions and pages.

// Virtual yen every attendee starts with. Their personal budget adds the
// Deal Screening bonus and the recall bonus (F3): see personalBudget() in recall.ts.
export const BUDGET = 1_000_000;

// Bonus capital per closed recall round, by correct answers out of 3 (F3).
// 3/3 is "Perfect Due Diligence".
export const RECALL_BONUS = [0, 50_000, 100_000, 200_000] as const;

// Deal Screening bonus (approved 2026-12-11), by correct answers out of the 10
// screening questions (5 startups since 2026-12-14; the tiers kept their share:
// all, 3/4 and half), counted once Deal Screening is closed: the first tier
// an attendee reaches. 10/10 also earns the Sharp Eye bonus stamp.
// Max budget: BUDGET + ¥200,000 + 5 × ¥200,000 = ¥2,200,000.
export const SCREENING_BONUS: readonly { min: number; bonus: number }[] = [
  { min: 10, bonus: 200_000 },
  { min: 8, bonus: 100_000 },
  { min: 5, bonus: 50_000 },
];

// How often phones poll the event_state row (P3: "live" means within ~3s).
export const STATE_POLL_MS = 3_000;

// How often /invest polls the investing_progress view ("87 people have
// invested") while investing is open (F4).
export const PROGRESS_POLL_MS = 5_000;

// The Term Sheet's −/+ buttons move this much yen (F4). Every budget is a
// multiple of it (¥1,000,000 + bonuses of ¥50k/100k/200k).
export const INVEST_STEP = 50_000;

// Groups are formed with k = ceil(N / TARGET_GROUP_SIZE).
export const TARGET_GROUP_SIZE = 20;

export function formatYen(amount: number): string {
  return `¥${amount.toLocaleString("en-US")}`;
}
