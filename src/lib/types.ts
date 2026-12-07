import type { Database } from "./supabase/database.types";

export type EventState = Database["public"]["Tables"]["event_state"]["Row"];

export type ErrorCode =
  | "UNKNOWN_ATTENDEE"
  | "INVALID_INPUT"
  | "REGISTRATION_FULL"
  | "GUESSING_CLOSED"
  | "INVESTING_CLOSED"
  | "OVER_BUDGET"
  | "SELF_INVEST"
  | "QA_CLOSED"
  | "UNAUTHORIZED"
  | "GROUPS_LOCKED"
  | "CARD_NOT_FOUND"
  | "SERVER_ERROR";

const MESSAGES: Record<ErrorCode, string> = {
  UNKNOWN_ATTENDEE: "We couldn't find your registration. Please register again.",
  INVALID_INPUT: "Please check your input.",
  REGISTRATION_FULL: "Registration is full.",
  GUESSING_CLOSED: "Guessing is closed.",
  INVESTING_CLOSED: "Investing is closed.",
  OVER_BUDGET: "That's more than your budget.",
  SELF_INVEST: "You can't invest in your own startup.",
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
