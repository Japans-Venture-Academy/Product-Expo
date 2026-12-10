import "server-only";

import type { RecallQuestionId, StartupId } from "./startups";

// `import "server-only"` makes the build fail if a client component imports this,
// so answers never reach the browser before their reveal.

// Deal Screening: index (0–2) of the true description in each startup's
// quizOptions. Sent to phones only after `quiz_revealed`.
// `Record<StartupId, number>` makes tsc fail if a startup is added or removed
// in startups.ts without updating this map.
export const ANSWERS: Record<StartupId, number> = {
  aurora: 1,
  kumo: 0,
  midori: 2,
  sensei: 0,
};

// Recall rounds: index (0–2) of the correct option for each recall question.
// Sent to phones only once that startup's round is closed.
// `Record<RecallQuestionId, …>` makes tsc fail if a question has no answer.
export const RECALL_ANSWERS: Record<RecallQuestionId, 0 | 1 | 2> = {
  "aurora-q1": 1,
  "aurora-q2": 0,
  "aurora-q3": 2,
  "kumo-q1": 1,
  "kumo-q2": 1,
  "kumo-q3": 0,
  "midori-q1": 2,
  "midori-q2": 1,
  "midori-q3": 0,
  "sensei-q1": 2,
  "sensei-q2": 0,
  "sensei-q3": 1,
};
