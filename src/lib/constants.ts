// Rules shared by server actions and pages.

// Virtual yen each attendee can invest in total.
export const BUDGET = 1_000_000;

// How often phones poll the event_state row (P3: "live" means within ~3s).
export const STATE_POLL_MS = 3_000;

// How often /invest polls the investment_totals view for demand bars (D14).
export const DEMAND_POLL_MS = 5_000;

// Groups are formed with k = ceil(N / TARGET_GROUP_SIZE).
export const TARGET_GROUP_SIZE = 20;

export function formatYen(amount: number): string {
  return `¥${amount.toLocaleString("en-US")}`;
}
