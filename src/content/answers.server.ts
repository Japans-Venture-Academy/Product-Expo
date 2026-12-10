import "server-only";

import type { RecallQuestionId, StartupId } from "./startups";

// `import "server-only"` makes the build fail if a client component imports this,
// so answers never reach the browser before their reveal.

// Deal Screening: index (0–2) of the true description in each startup's
// quizOptions. Sent to phones only after `quiz_revealed`.
// `Record<StartupId, number>` makes tsc fail if a startup is added or removed
// in startups.ts without updating this map.
export const ANSWERS: Record<StartupId, number> = {
  aeruba: 1,
  commumate: 2,
  folio: 0,
  weare: 1,
};

// Recall rounds: index (0–2) of the correct option for each recall question.
// Sent to phones only once that startup's round is closed.
// `Record<RecallQuestionId, …>` makes tsc fail if a question has no answer.
export const RECALL_ANSWERS: Record<RecallQuestionId, 0 | 1 | 2> = {
  "aeruba-q1": 1,
  "aeruba-q2": 0,
  "aeruba-q3": 2,
  "commumate-q1": 0,
  "commumate-q2": 1,
  "commumate-q3": 0,
  "folio-q1": 2,
  "folio-q2": 1,
  "folio-q3": 0,
  "weare-q1": 0,
  "weare-q2": 0,
  "weare-q3": 1,
};
