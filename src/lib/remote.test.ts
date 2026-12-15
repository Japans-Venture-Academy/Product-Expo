import { describe, expect, it } from "vitest";

import { STARTUPS } from "@/content/startups";
import { TIMELINE } from "@/content/timeline";
import { remoteStepIndex as stepIndexOf, remoteSteps, type Op, type RemoteState } from "@/lib/remote";

const remoteStepIndex = (state: RemoteState, teams: typeof STARTUPS) => stepIndexOf(state, teams, TIMELINE);

const start: RemoteState = {
  registration_open: false,
  guessing_open: false,
  quiz_revealed: false,
  qa_open: false,
  investing_open: false,
  investing_revealed: false,
  current_pitch: null,
  recall_round: null,
  recall_closed: [],
  timeline_now: null,
};

// What the admin server actions do to event_state, in miniature.
function apply(state: RemoteState, ops: Op[]): RemoteState {
  let s = { ...state, recall_closed: [...state.recall_closed] };
  for (const op of ops) {
    if (op.kind === "phase") s = { ...s, [op.flag]: op.value };
    else if (op.kind === "pitch") s = { ...s, current_pitch: op.startupId };
    else if (op.kind === "timeline") s = { ...s, timeline_now: op.index };
    else if (op.kind === "recall-open") {
      expect(s.recall_round).toBeNull();
      expect(s.investing_open).toBe(false);
      s = { ...s, recall_round: op.startupId };
    } else if (op.kind === "recall-close") {
      expect(s.recall_round).not.toBeNull();
      s = { ...s, recall_closed: [...s.recall_closed, s.recall_round!], recall_round: null };
    }
  }
  return s;
}

const steps = remoteSteps(STARTUPS, TIMELINE);

describe("host remote", () => {
  it("has the run of show in order: doors, 4 steps per team, then investing and results", () => {
    expect(steps).toHaveLength(3 + STARTUPS.length * 4 + 4);
    expect(steps.map((s) => s.label).slice(0, 7)).toEqual([
      "Before doors",
      "Doors open",
      "Opening",
      `${STARTUPS[0].name} pitching`,
      `${STARTUPS[0].name} Q&A`,
      `${STARTUPS[0].name} recall round`,
      `${STARTUPS[0].name} round results`,
    ]);
    expect(steps.at(-2)?.label).toBe("Results revealed");
    expect(steps.at(-1)?.label).toBe("Networking");
  });

  it("▶ moves exactly one step forward, from the reset state to the results", () => {
    let state = start;
    expect(remoteStepIndex(state, STARTUPS)).toBe(0);
    for (let i = 1; i < steps.length; i++) {
      state = apply(state, steps[i].do);
      expect(remoteStepIndex(state, STARTUPS), steps[i].label).toBe(i);
    }
    expect(state.recall_closed).toEqual(STARTUPS.map((s) => s.id));
    expect(state.guessing_open).toBe(false);
    expect(state.qa_open).toBe(false);
    // nobody stays "on stage" after the pitches (2026-12-14)
    expect(state.current_pitch).toBeNull();
  });

  it("◀ goes back exactly one step wherever it is allowed", () => {
    let state = start;
    for (let i = 1; i < steps.length; i++) {
      state = apply(state, steps[i].do);
      const undo = steps[i].undo;
      if (undo) expect(remoteStepIndex(apply(state, undo), STARTUPS), `undo ${steps[i].label}`).toBe(i - 1);
    }
  });

  it("never offers ◀ for a recall round (closed is final) and asks before the irreversible steps", () => {
    for (const s of steps.filter((s) => s.do.some((op) => op.kind === "recall-open" || op.kind === "recall-close"))) {
      expect(s.undo).toBeUndefined();
      expect(s.noUndo).toBeTruthy();
    }
    for (const s of steps.filter((s) => s.do.some((op) => op.kind === "recall-close"))) expect(s.confirm).toBeTruthy();
    expect(steps.at(-2)?.confirm).toBeTruthy();
  });

  it("moves the phones' timeline along: every cue is reached in order, and ◀ puts it back", () => {
    let state = start;
    const seen: (number | null)[] = [state.timeline_now];
    for (let i = 1; i < steps.length; i++) {
      const before = state.timeline_now;
      state = apply(state, steps[i].do);
      if (state.timeline_now !== before) seen.push(state.timeline_now);
      const undo = steps[i].undo;
      if (undo) expect(apply(state, undo).timeline_now, `undo ${steps[i].label}`).toBe(before);
    }
    expect(seen).toEqual([null, ...TIMELINE.map((_, i) => i)]);
  });

  it("Opening is its own step between doors and the first pitch", () => {
    const doors = { ...start, registration_open: true, guessing_open: true, timeline_now: 0 };
    expect(remoteStepIndex(doors, STARTUPS)).toBe(1);
    expect(remoteStepIndex({ ...doors, timeline_now: 1 }, STARTUPS)).toBe(2);
  });

  it("follows switches flipped by hand further down the admin page", () => {
    expect(remoteStepIndex({ ...start, registration_open: true }, STARTUPS)).toBe(1);
    // Results stay on the last closed team until the next pitch is set.
    expect(remoteStepIndex({ ...start, current_pitch: STARTUPS[0].id, recall_closed: [STARTUPS[0].id] }, STARTUPS)).toBe(6);
    expect(remoteStepIndex({ ...start, current_pitch: STARTUPS[1].id, recall_closed: [STARTUPS[0].id] }, STARTUPS)).toBe(7);
    expect(remoteStepIndex({ ...start, recall_closed: STARTUPS.map((s) => s.id), investing_open: true }, STARTUPS)).toBe(steps.length - 4);
  });
});
