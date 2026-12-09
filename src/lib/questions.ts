import { GOALS, type GoalId } from "@/content/goals";
import {
  GENERAL_QUESTIONS,
  GOAL_QUESTIONS,
  INTRO_QUESTIONS,
  ORG_QUESTIONS,
  ROLE_QUESTIONS,
  SECTOR_QUESTIONS,
  SHARED_SECTOR_QUESTIONS,
  STARTUP_QUESTIONS,
} from "@/content/questions";
import { SECTORS, type Sector } from "@/content/sectors";
import type { Role } from "@/content/starters";

// Questions to ask one specific person, shown to registered attendees who scan
// their QR card (/card). Built from their profile, most personal first: their startup, their
// intro, an interest you share, their goals, their other interests, where they
// study or work, their role. Pure and deterministic: the same person always
// gets the same questions, and the `seed` (their card id) picks between
// variants so two people with similar profiles still get different ones.

export const MAX_QUESTIONS = 5;

export type QuestionSubject = {
  seed: string;
  role: Role;
  organization: string | null;
  startupName: string | null;
  intro: string | null;
  sectors: readonly string[];
  lookingFor: readonly string[];
};

// FNV-1a: a tiny, stable string hash. Only used to pick variants, not for security.
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function pick<T>(list: readonly T[], seed: string, slot: string): T | undefined {
  return list.length === 0 ? undefined : list[hash(`${seed}:${slot}`) % list.length];
}

const fill = (template: string, key: string, value: string) => template.replaceAll(`{${key}}`, value);

const isSector = (s: string): s is Sector => (SECTORS as readonly string[]).includes(s);
const isGoal = (g: string): g is GoalId => GOALS.some((goal) => goal.id === g);

export function personalQuestions(person: QuestionSubject, sharedSectors: readonly string[] = []): string[] {
  const { seed } = person;
  const sectors = person.sectors.filter(isSector);
  const shared = sharedSectors.filter(isSector).filter((s) => sectors.includes(s));
  const goals = person.lookingFor.filter(isGoal);

  const candidates: (string | undefined)[] = [];

  if (person.startupName) {
    const startup = person.startupName;
    candidates.push(fill(pick(STARTUP_QUESTIONS, seed, "startup") ?? "", "startup", startup));
  }
  if (person.intro?.trim()) candidates.push(pick(INTRO_QUESTIONS, seed, "intro"));

  const sharedSector = pick(shared, seed, "shared");
  if (sharedSector) candidates.push(fill(pick(SHARED_SECTOR_QUESTIONS, seed, "shared-q") ?? "", "sector", sharedSector));

  const goal = pick(goals, seed, "goal");
  if (goal) candidates.push(pick(GOAL_QUESTIONS[goal], seed, `goal-${goal}`));

  // Prefer an interest the shared-sector question didn't already cover.
  const others = sectors.filter((s) => s !== sharedSector);
  const sector = pick(others.length > 0 ? others : sectors, seed, "sector");
  if (sector) candidates.push(pick(SECTOR_QUESTIONS[sector], seed, `sector-${sector}`));

  const org = person.organization?.trim();
  if (org) candidates.push(fill(pick(ORG_QUESTIONS, seed, "org") ?? "", "org", org));

  candidates.push(pick(ROLE_QUESTIONS[person.role] ?? [], seed, "role"));

  // General questions come last, starting at a seeded position.
  const start = hash(`${seed}:general`);
  for (let i = 0; i < GENERAL_QUESTIONS.length; i++) {
    candidates.push(GENERAL_QUESTIONS[(start + i) % GENERAL_QUESTIONS.length]);
  }

  const questions: string[] = [];
  for (const q of candidates) {
    if (q && !questions.includes(q)) questions.push(q);
    if (questions.length === MAX_QUESTIONS) break;
  }
  return questions;
}
