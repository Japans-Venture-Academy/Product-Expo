// Rules shared by server actions and pages.

// Virtual yen every attendee starts with. Their personal budget adds the
// recall bonus (F3): see personalBudget() in recall.ts.
export const BUDGET = 1_000_000;

// Bonus capital per closed recall round, by correct answers out of 3 (F3).
// 3/3 is "Perfect Due Diligence". Max budget: BUDGET + 4 × ¥200,000 = ¥1,800,000.
export const RECALL_BONUS = [0, 50_000, 100_000, 200_000] as const;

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
