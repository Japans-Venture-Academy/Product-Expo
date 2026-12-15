import type { Database } from "./supabase/database.types";

export type EventState = Database["public"]["Tables"]["event_state"]["Row"];

export type ErrorCode =
  | "UNKNOWN_ATTENDEE"
  | "INVALID_INPUT"
  | "REGISTRATION_FULL"
  | "REGISTRATION_CLOSED"
  | "INVALID_EVENT_CODE"
  | "GUESSING_CLOSED"
  | "INVESTING_CLOSED"
  | "INVESTING_OPEN"
  | "RECALL_CLOSED"
  | "OWN_ROUND"
  | "OWN_SCREENING"
  | "RECALL_ROUND_OPEN"
  | "SCREENING_OPEN"
  | "ANSWERS_OUT"
  | "RESULTS_OUT"
  | "RECALL_ALREADY_CLOSED"
  | "NO_RECALL_ROUND"
  | "OVER_BUDGET"
  | "SELF_INVEST"
  | "NOT_INVESTED"
  | "QA_CLOSED"
  | "UNAUTHORIZED"
  | "GROUPS_LOCKED"
  | "CARD_NOT_FOUND"
  | "SERVER_ERROR";

const MESSAGES: Record<ErrorCode, string> = {
  UNKNOWN_ATTENDEE: "We couldn't find your registration. Please register again.",
  INVALID_INPUT: "Please check your input.",
  REGISTRATION_FULL: "Registration is full.",
  REGISTRATION_CLOSED: "Registration isn't open right now. Ask the reception desk.",
  INVALID_EVENT_CODE: "That event code doesn't match. Check the code on your name card or on the screen.",
  GUESSING_CLOSED: "Guessing is closed.",
  INVESTING_CLOSED: "Investing is closed.",
  INVESTING_OPEN: "Close investing first.",
  RECALL_CLOSED: "This recall round is closed.",
  OWN_ROUND: "You can't answer your own startup's round.",
  OWN_SCREENING: "You can't screen your own startup.",
  RECALL_ROUND_OPEN: "A recall round is still open. Close it first.",
  SCREENING_OPEN: "Deal Screening is still open. Close it first: its bonus counts once it is closed.",
  ANSWERS_OUT: "The screening answers are revealed. Hide them first, or phones could copy them.",
  RESULTS_OUT: "The investment results are revealed. Hide them first, or phones could chase the leader.",
  RECALL_ALREADY_CLOSED: "That round is already closed: its answers are out.",
  NO_RECALL_ROUND: "No recall round is open.",
  OVER_BUDGET: "That's more than your budget.",
  SELF_INVEST: "You can't invest in your own startup.",
  NOT_INVESTED: "Invest in this startup first, then tell us why.",
  QA_CLOSED: "Questions are closed right now.",
  UNAUTHORIZED: "Admin login required.",
  GROUPS_LOCKED: "Groups are already revealed and can't be re-formed.",
  CARD_NOT_FOUND: "This card doesn't exist anymore. Ask them to show their QR code again.",
  SERVER_ERROR: "Something went wrong. Please try again.",
};

// Every server action returns this shape instead of throwing, so the client can
// branch on `code` (e.g. UNKNOWN_ATTENDEE → re-register, R4/D16).
export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; code: ErrorCode; message: string; fieldErrors?: Record<string, string> };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(code: ErrorCode, fieldErrors?: Record<string, string>): { ok: false; code: ErrorCode; message: string; fieldErrors?: Record<string, string> } {
  return fieldErrors ? { ok: false, code, message: MESSAGES[code], fieldErrors } : { ok: false, code, message: MESSAGES[code] };
}
