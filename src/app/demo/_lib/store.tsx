"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";

import type { Sector } from "@/content/sectors";
import { STARTUPS, type StartupId } from "@/content/startups";
import { BUDGET } from "@/lib/constants";
import { readStored, useStoredValue, writeStored } from "@/lib/storage";

import type { Reason } from "./data";

// DEMO ONLY. The whole demo lives in this phone's localStorage under one key:
// no server action, no database, nothing other phones can see.

const KEY = "jva:feedback-demo:v1";

export type Reaction = {
  interested: boolean;
  reasons: Reason[];
  note: string; // private, only on this phone
  feedback: string; // short feedback for the team (would be anonymous)
  draft: number; // pencilled-in amount
};

export type Profile = {
  name: string;
  org: string;
  intro: string;
  sectors: Sector[];
  helpWith: string[];
  lookingFor: string[];
  show: { org: boolean; intro: boolean; interests: boolean; signals: boolean; linkedin: boolean; instagram: boolean };
};

export type DemoState = {
  step: number; // the host remote: which part of the evening it is
  bonus: number; // recall bonus already earned (the real app computes this)
  mustUseAll: boolean; // the rule to decide: must the whole fund be invested?
  reactions: Partial<Record<StartupId, Reaction>>;
  submitted: Partial<Record<StartupId, number>> | null; // the final portfolio, once sent
  viewed: StartupId[]; // full cards opened (for the "Explorer" badge)
  questions: { startupId: StartupId; body: string }[];
  profile: Profile;
  saved: { personId: string; note: string }[];
};

export const EMPTY_REACTION: Reaction = { interested: false, reasons: [], note: "", feedback: "", draft: 0 };

const INITIAL: DemoState = {
  step: 1,
  bonus: 200_000,
  mustUseAll: true,
  reactions: {},
  submitted: null,
  viewed: [],
  questions: [],
  profile: {
    name: "Ren Ito",
    org: "Tokyo University of Science",
    intro: "Curious about startups, building side projects.",
    sectors: ["AI", "Edtech", "Consumer"],
    helpWith: ["Engineering", "Product"],
    lookingFor: ["Internship", "Feedback"],
    show: { org: true, intro: true, interests: true, signals: true, linkedin: true, instagram: false },
  },
  saved: [],
};

function parse(raw: string | null | undefined): DemoState {
  if (!raw) return INITIAL;
  try {
    const s = JSON.parse(raw) as Partial<DemoState>;
    return { ...INITIAL, ...s, profile: { ...INITIAL.profile, ...s.profile, show: { ...INITIAL.profile.show, ...s.profile?.show } } };
  } catch {
    return INITIAL;
  }
}

/* ---------- the evening, as the host remote moves through it ---------- */

export const STEPS: string[] = [
  ...STARTUPS.flatMap((s) => [`${s.name} pitching`, `${s.name} Q&A`]),
  "All pitched: final portfolio round",
  "Investing closed · networking",
  "Results revealed",
];
export const FINAL_STEP = STARTUPS.length * 2;

export function phaseOf(step: number) {
  const pitching = step < FINAL_STEP;
  const index = pitching ? Math.floor(step / 2) : -1;
  return {
    onStage: pitching ? STARTUPS[index].id : null,
    qaOpen: pitching && step % 2 === 1,
    // A team's full card (and its reactions + draft) opens at its Q&A.
    unlocked: (id: StartupId) => step >= STARTUPS.findIndex((s) => s.id === id) * 2 + 1,
    pitchesDone: step >= FINAL_STEP,
    finalOpen: step === FINAL_STEP,
    closed: step > FINAL_STEP,
    revealed: step >= FINAL_STEP + 2,
    groupsOut: step > FINAL_STEP,
  };
}
export type Phase = ReturnType<typeof phaseOf>;

/* ---------- context ---------- */

type Ctx = {
  state: DemoState;
  phase: Phase;
  budget: number;
  update: (fn: (s: DemoState) => DemoState) => void;
  react: (id: StartupId, patch: Partial<Reaction>) => void;
  reset: () => void;
};

const DemoContext = createContext<Ctx | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  // On the server (and for the first moment on a hard reload) there is no
  // localStorage yet: render the starting state, then swap in the saved one.
  // Rendering something on the server keeps Next's instant-navigation check happy.
  const raw = useStoredValue(KEY);
  const state = useMemo(() => parse(raw), [raw]);

  const update = useCallback((fn: (s: DemoState) => DemoState) => {
    writeStored(KEY, JSON.stringify(fn(parse(readStored(KEY)))));
  }, []);
  const react = useCallback(
    (id: StartupId, patch: Partial<Reaction>) =>
      update((s) => ({ ...s, reactions: { ...s.reactions, [id]: { ...EMPTY_REACTION, ...s.reactions[id], ...patch } } })),
    [update],
  );
  const reset = useCallback(() => writeStored(KEY, null), []);

  const value = useMemo(
    () => ({ state, phase: phaseOf(state.step), budget: BUDGET + state.bonus, update, react, reset }),
    [state, update, react, reset],
  );
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): Ctx {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemo needs <DemoProvider>");
  return ctx;
}

export const reactionOf = (s: DemoState, id: StartupId): Reaction => ({ ...EMPTY_REACTION, ...s.reactions[id] });
export const draftTotal = (s: DemoState) => STARTUPS.reduce((sum, st) => sum + (s.reactions[st.id]?.draft ?? 0), 0);
