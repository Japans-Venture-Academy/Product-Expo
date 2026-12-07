// The /stage projector page (F5): which screen to show, and the reveal order.
// Pure functions, so the rules are unit-tested.

import { rankStartups, type StartupTotal } from "./scoring";
import type { EventState } from "./types";

export type StageMode =
  | { kind: "join" }
  | { kind: "pitch"; startupId: string }
  | { kind: "recall-open"; startupId: string }
  | { kind: "recall-results"; startupId: string }
  | { kind: "investing" }
  | { kind: "investing-closed" }
  | { kind: "reveal" };

type StageState = Pick<EventState, "current_pitch" | "recall_round" | "recall_closed" | "investing_open" | "investing_revealed">;

// Picked automatically from event_state, following the run of show:
// Join → (per team) Now pitching → Recall open → Recall results → … →
// Investing → (closed, waiting) → Reveal. A round's results stay up until the
// admin sets the next pitch.
export function stageMode(state: StageState, investorCount: number): StageMode {
  if (state.investing_revealed) return { kind: "reveal" };
  if (state.investing_open) return { kind: "investing" };
  if (state.recall_round) return { kind: "recall-open", startupId: state.recall_round };
  if (investorCount > 0) return { kind: "investing-closed" };
  const lastClosed = state.recall_closed.at(-1);
  if (lastClosed && (state.current_pitch === null || state.current_pitch === lastClosed)) {
    return { kind: "recall-results", startupId: lastClosed };
  }
  if (state.current_pitch) return { kind: "pitch", startupId: state.current_pitch };
  return { kind: "join" };
}

// Every startup, lowest total first: the MC reveals them one at a time and
// the last one is the Audience Award. Same tie-breaks as the results page.
export function revealOrder(startupIds: readonly string[], totals: readonly StartupTotal[]): StartupTotal[] {
  return [...rankStartups(startupIds, totals)].reverse();
}

// "9:05" from a number of seconds (never negative).
export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
