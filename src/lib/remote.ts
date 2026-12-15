// The admin's host remote: the run of show (EXPO_CHANGES.md §4) as one list of
// steps, with ▶ = next step and ◀ = undo the last one. Pure functions, so the
// order is unit-tested. The admin panel turns each Op into an existing admin
// server action, so every rule (isAdmin, recall/investing checks) still runs
// on the server.

import type { TimelineCue, TimelineItem } from "@/content/timeline";

import type { EventState } from "./types";

export type RemoteFlag = "registration_open" | "guessing_open" | "quiz_revealed" | "qa_open" | "investing_open" | "investing_revealed";

export type Op =
  | { kind: "phase"; flag: RemoteFlag; value: boolean }
  | { kind: "pitch"; startupId: string | null }
  | { kind: "recall-open"; startupId: string }
  | { kind: "recall-close" }
  | { kind: "announce"; text: string }
  | { kind: "timeline"; index: number | null };

export type RemoteStep = {
  label: string;
  detail: string;
  // What ▶ does to get from the previous step to this one.
  do: Op[];
  // What ◀ does to go back to the previous step. Missing = can't be undone.
  undo?: Op[];
  noUndo?: string;
  // Asked with a yes/no pop-up before ▶ runs this step.
  confirm?: string;
};

export type RemoteState = Pick<
  EventState,
  | "registration_open"
  | "guessing_open"
  | "quiz_revealed"
  | "qa_open"
  | "investing_open"
  | "investing_revealed"
  | "current_pitch"
  | "recall_round"
  | "recall_closed"
  | "timeline_now"
>;

type Team = { id: string; name: string };

const phase = (flag: RemoteFlag, value: boolean): Op => ({ kind: "phase", flag, value });

export const TERM_SHEET_ANNOUNCEMENT = "Term Sheet is open: 10 minutes!";

// Teams pitch in the order of src/content/startups.ts. Steps that start a new
// part of the evening also move the phones' timeline to the item with that
// cue (src/content/timeline.ts).
export function remoteSteps(teams: readonly Team[], timeline: readonly TimelineItem[]): RemoteStep[] {
  const at = (cue: TimelineCue): Op => ({ kind: "timeline", index: timeline.findIndex((i) => i.cue === cue) });
  const steps: RemoteStep[] = [
    { label: "Before doors", detail: "Everything is closed.", do: [] },
    {
      label: "Doors open",
      detail: "Registration and Deal Screening open. The stage shows the Join QR.",
      do: [phase("registration_open", true), phase("guessing_open", true), at("doors")],
      undo: [phase("guessing_open", false), phase("registration_open", false), { kind: "timeline", index: null }],
    },
    {
      label: "Opening",
      detail: "The MC's welcome. Phones' timeline shows Opening; Deal Screening stays open.",
      do: [at("opening")],
      undo: [at("doors")],
    },
  ];
  teams.forEach((team, i) => {
    const first = i === 0;
    steps.push(
      {
        label: `${team.name} pitching`,
        detail: first ? "Deal Screening closes. The stage shows Now pitching." : "The stage shows Now pitching.",
        do: first ? [phase("guessing_open", false), { kind: "pitch", startupId: team.id }, at("pitches")] : [{ kind: "pitch", startupId: team.id }],
        undo: first
          ? [{ kind: "pitch", startupId: null }, phase("guessing_open", true), at("opening")]
          : [{ kind: "pitch", startupId: teams[i - 1].id }],
      },
      {
        label: `${team.name} Q&A`,
        detail: "Phones can send questions to the founders.",
        do: [phase("qa_open", true)],
        undo: [phase("qa_open", false)],
      },
      {
        label: `${team.name} recall round`,
        detail: "Q&A closes. Phones get the round (about 60–90 s).",
        do: [phase("qa_open", false), { kind: "recall-open", startupId: team.id }],
        noUndo: "An open recall round can only be closed (▶), not taken back.",
      },
      {
        label: `${team.name} round results`,
        detail: "Answers go out and the bonus capital is added. Final.",
        do: [{ kind: "recall-close" }],
        noUndo: "Closed recall rounds are final: the answers are out.",
        confirm: `Close the ${team.name} recall round? Its answers go out and the bonus is added. This can't be undone.`,
      },
    );
  });
  // The pitches are over: nobody is on stage any more, so the phones' Pitch
  // room and Dashboard stop showing the last team as live.
  const lastTeam = teams.at(-1)?.id ?? null;
  steps.push(
    {
      label: "Term Sheet open",
      detail: `Investing opens and every phone gets "${TERM_SHEET_ANNOUNCEMENT}" Press T on the stage for the timer.`,
      do: [{ kind: "pitch", startupId: null }, phase("investing_open", true), { kind: "announce", text: TERM_SHEET_ANNOUNCEMENT }, at("invest")],
      undo: [phase("investing_open", false), { kind: "pitch", startupId: lastTeam }, at("pitches")],
      confirm: "Open the Term Sheet on every phone?",
    },
    {
      label: "Investing closed",
      detail: "Investing closes and the Deal Screening answers go out. Booths promo and Shaha's speech.",
      do: [phase("investing_open", false), phase("quiz_revealed", true)],
      undo: [phase("quiz_revealed", false), phase("investing_open", true)],
      confirm: "Close investing? Phones can't change their portfolio after this.",
    },
    {
      label: "Results revealed",
      detail: "Exit Day on phones; press Space on the stage to reveal the Audience Award.",
      do: [phase("investing_revealed", true), at("results")],
      undo: [phase("investing_revealed", false), at("invest")],
      confirm: "Reveal the investment results on every phone and the stage?",
    },
    {
      label: "Networking",
      detail: "After the closing and group photo. Phones' timeline shows Networking.",
      do: [at("networking")],
      undo: [at("results")],
    },
  );
  return steps;
}

// Where the evening is, read from event_state: the furthest step it has
// reached. Nothing is stored, so a reload or a second admin phone agrees, and
// the switches further down the admin page still work alongside the remote.
export function remoteStepIndex(state: RemoteState, teams: readonly Team[], timeline: readonly TimelineItem[]): number {
  const last = 3 + teams.length * 4 + 3;
  if (state.investing_revealed) {
    const networking = timeline.findIndex((i) => i.cue === "networking");
    return state.timeline_now !== null && state.timeline_now >= networking ? last : last - 1;
  }
  if (state.investing_open) return last - 3;
  if (state.quiz_revealed) return last - 2;
  for (let i = teams.length - 1; i >= 0; i--) {
    const id = teams[i].id;
    const base = 3 + i * 4;
    if (state.recall_closed.includes(id)) return base + 3;
    if (state.recall_round === id) return base + 2;
    if (state.current_pitch === id) return state.qa_open ? base + 1 : base;
  }
  if (state.registration_open || state.guessing_open) {
    const opening = timeline.findIndex((i) => i.cue === "opening");
    return state.timeline_now !== null && state.timeline_now >= opening ? 2 : 1;
  }
  return 0;
}
