import "server-only";

import type { NumberQuestionId, RecallQuestionId, StartupId } from "./startups";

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
  cogita: 0, // PLACEHOLDER until Cogita sends its content
};

// Deal Screening "Guess the number": index (0–2) of the right option of each
// startup's number question. Sent with ANSWERS, after `quiz_revealed`.
export const NUMBER_ANSWERS: Record<NumberQuestionId, 0 | 1 | 2> = {
  "aeruba-n": 1,
  "commumate-n": 2,
  "folio-n": 1,
  "weare-n": 2,
  "cogita-n": 0, // PLACEHOLDER
};

// The whole Deal Screening key: description picks and number questions.
export const SCREENING_ANSWERS: Readonly<Record<string, number>> = { ...ANSWERS, ...NUMBER_ANSWERS };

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
  "folio-q2": 0,
  "folio-q3": 0,
  "weare-q1": 0,
  "weare-q2": 1,
  "weare-q3": 1,
  "cogita-q1": 0, // PLACEHOLDER (cogita-q1..q3)
  "cogita-q2": 0,
  "cogita-q3": 0,
};
