"use server";

import { BRIEFS } from "@/content/briefs.server";
import type { InvestReason } from "@/content/reasons";
import { SCREENING_IDS, STARTUPS } from "@/content/startups";
import { findAttendee, getEventState, guarded, selectAll } from "@/lib/attendee.server";
import { briefsAvailable, type Brief } from "@/lib/brief";
import { BUDGET } from "@/lib/constants";
import { isInvestReason } from "@/lib/reasons";
import { personalBudget, recallResults, type RoundResult } from "@/lib/recall";
import { closedRecallKey, myRecallResults, ROUNDS } from "@/lib/recall.server";
import { screeningIdsFor, type ScreeningResult } from "@/lib/screening";
import { myScreening } from "@/lib/screening.server";
import { rankStartups } from "@/lib/scoring";
import { serviceClient } from "@/lib/supabase/server";
import type { StampProgress } from "@/lib/stamps";
import { computeWrap, investorPersona, stampSummary, topPick, type Persona, type StampSummary, type WrapFact } from "@/lib/wrap";
import { fail, ok, type ActionResult, type ErrorCode } from "@/lib/types";

export type MyInvestments = {
  allocations: Record<string, number>;
  ownStartupId: string | null;
  // Personal budget (F3) = baseBudget + the Deal Screening bonus + the recall
  // bonus of every closed round.
  budget: number;
  baseBudget: number;
  bonuses: RoundResult[];
  /** My Deal Screening result once it is closed (count and bonus only), else null. */
  screening: ScreeningResult | null;
  /** My one-tap reason per startup I backed (only my own). */
  reasons: Record<string, InvestReason>;
  /** My own display name, for the term sheet I sign. */
  name: string;
};

export async function getMyInvestments(token: string): Promise<ActionResult<MyInvestments>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const state = await getEventState();
    const db = serviceClient();
    const [{ data, error }, { results }, reasons, screening] = await Promise.all([
      db.from("investments").select("startup_id, amount").eq("attendee_id", me.id),
      myRecallResults(me.id, state.recall_closed),
      db.from("investment_reasons").select("startup_id, reason").eq("attendee_id", me.id),
      myScreening(me, state),
    ]);
    if (error) throw error;
    if (reasons.error) throw reasons.error;
    return ok({
      name: me.name,
      reasons: Object.fromEntries(reasons.data.filter((r) => isInvestReason(r.reason)).map((r) => [r.startup_id, r.reason as InvestReason])),
      allocations: Object.fromEntries(data.map((i) => [i.startup_id, i.amount])),
      ownStartupId: me.startup_id,
      budget: personalBudget(results, screening?.bonus),
      baseBudget: BUDGET,
      bonuses: results,
      screening,
    });
  });
}

export type Briefs = { available: false } | { available: true; briefs: Record<string, Brief> };

// The investment briefs (approved 2026-12-11). They say what each startup does,
// so before briefsAvailable() (guessing closed, investing open or revealed)
// this returns nothing but `available: false`.
export async function getBriefs(token: string): Promise<ActionResult<Briefs>> {
  return guarded<Briefs>(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const state = await getEventState();
    if (!briefsAvailable(state)) return ok({ available: false });
    return ok({ available: true, briefs: { ...BRIEFS } });
  });
}

// Errors raised by replace_investments() → result codes.
const SQL_ERRORS: Record<string, ErrorCode> = {
  UNKNOWN_ATTENDEE: "UNKNOWN_ATTENDEE",
  INVESTING_CLOSED: "INVESTING_CLOSED",
  OVER_BUDGET: "OVER_BUDGET",
  STARTUP_NOT_ALLOWED: "SELF_INVEST",
  INVALID_ALLOCATIONS: "INVALID_INPUT",
  NEGATIVE_AMOUNT: "INVALID_INPUT",
  DUPLICATE_STARTUP: "INVALID_INPUT",
};

// Replace all of my allocations. The checks here give friendly errors early;
// replace_investments() repeats the important ones inside one locked
// transaction, so racing tabs or a racing "close investing" stay correct (R1).
export async function submitInvestments(token: string, allocations: Record<string, number>): Promise<ActionResult> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");

    if (typeof allocations !== "object" || allocations === null) return fail("INVALID_INPUT");
    const entries = Object.entries(allocations);
    for (const [startupId, amount] of entries) {
      if (!STARTUPS.some((s) => s.id === startupId) || !Number.isSafeInteger(amount) || amount < 0) {
        return fail("INVALID_INPUT");
      }
    }
    const nonZero = entries.filter(([, amount]) => amount > 0);
    if (nonZero.some(([startupId]) => startupId === me.startup_id)) return fail("SELF_INVEST");

    const state = await getEventState();
    if (!state.investing_open) return fail("INVESTING_CLOSED");

    // The personal budget is computed here on the server, never sent by the
    // phone. Rounds can't close and Deal Screening can't open while investing
    // is open, so it can't change between this read and the SQL call.
    const [{ results }, screening] = await Promise.all([myRecallResults(me.id, state.recall_closed), myScreening(me, state)]);
    const budget = personalBudget(results, screening?.bonus);
    if (nonZero.reduce((sum, [, amount]) => sum + amount, 0) > budget) return fail("OVER_BUDGET");

    const { error } = await serviceClient().rpc("replace_investments", {
      p_attendee: me.id,
      p_allocations: nonZero.map(([startup_id, amount]) => ({ startup_id, amount })),
      p_allowed: STARTUPS.map((s) => s.id).filter((id) => id !== me.startup_id),
      p_budget: budget,
    });
    if (error) {
      const code = SQL_ERRORS[error.message];
      if (code) return fail(code);
      throw error;
    }
    return ok(null);
  });
}

// One-tap reason for a startup I backed (approved 2026-12-11): set, change, or
// clear it (null). Only while investing is open, never for my own startup,
// and only for a startup I have money in. Organizers see counts only
// (getAdminOverview → reasons).
export async function setInvestReason(token: string, startupId: string, reason: InvestReason | null): Promise<ActionResult> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    if (!STARTUPS.some((s) => s.id === startupId) || (reason !== null && !isInvestReason(reason))) return fail("INVALID_INPUT");
    if (startupId === me.startup_id) return fail("SELF_INVEST");
    const state = await getEventState();
    if (!state.investing_open) return fail("INVESTING_CLOSED");

    const db = serviceClient();
    if (reason === null) {
      const { error } = await db.from("investment_reasons").delete().eq("attendee_id", me.id).eq("startup_id", startupId);
      if (error) throw error;
      return ok(null);
    }
    const { data: investment, error: readError } = await db
      .from("investments")
      .select("amount")
      .eq("attendee_id", me.id)
      .eq("startup_id", startupId)
      .maybeSingle();
    if (readError) throw readError;
    if (!investment || investment.amount <= 0) return fail("NOT_INVESTED");
    const { error } = await db.from("investment_reasons").upsert({ attendee_id: me.id, startup_id: startupId, reason });
    if (error) throw error;
    return ok(null);
  });
}

export type InvestingResults =
  | { revealed: false }
  | { revealed: true; ranking: { startupId: string; name: string; total: number; investorCount: number }[] };

// Full ranking and the Audience Award, only after the admin reveals them.
export async function getInvestingResults(): Promise<ActionResult<InvestingResults>> {
  return guarded<InvestingResults>(async () => {
    const state = await getEventState();
    if (!state.investing_revealed) return ok({ revealed: false });
    const { data, error } = await serviceClient().from("investment_totals").select("*");
    if (error) throw error;
    const totals = data.map((t) => ({ startupId: t.startup_id!, total: t.total ?? 0, investorCount: t.investor_count ?? 0 }));
    const ranking = rankStartups(
      STARTUPS.map((s) => s.id),
      totals,
    ).map((t) => ({ ...t, name: STARTUPS.find((s) => s.id === t.startupId)!.name }));
    return ok({ revealed: true, ranking });
  });
}

export type MyWrap =
  | { revealed: false }
  | {
      revealed: true;
      facts: WrapFact[];
      /** for the share card: my biggest bet (with its colour) and my fund */
      topPick: { name: string; amount: number; color: string } | null;
      fund: number;
      /** my investor type (null if I didn't invest) */
      persona: Persona | null;
      /** my stamps, and the share of the room with all of them */
      stamps: StampSummary;
    };

// "Your Expo Wrapped" (Exit Day). Only after the investing reveal, like the
// ranking it is built from. The facts compare me with the room using counts
// and percentages only: no other attendee's name, choice or amount is sent.
export async function getMyWrap(token: string): Promise<ActionResult<MyWrap>> {
  return guarded<MyWrap>(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const state = await getEventState();
    if (!state.investing_revealed) return ok({ revealed: false });

    const db = serviceClient();
    const [people, investments, guesses, questions, recallAnswers, myReasons, totals, { results }, screening] = await Promise.all([
      selectAll((from, to) => db.from("attendees").select("id, created_at, startup_id").order("id").range(from, to)),
      selectAll((from, to) => db.from("investments").select("attendee_id, startup_id, amount").order("attendee_id").order("startup_id").range(from, to)),
      selectAll((from, to) => db.from("guesses").select("attendee_id, startup_id, updated_at").order("attendee_id").order("startup_id").range(from, to)),
      selectAll((from, to) => db.from("questions").select("attendee_id").order("id").range(from, to)),
      selectAll((from, to) =>
        db.from("recall_answers").select("attendee_id, question_id, option_index").order("attendee_id").order("question_id").range(from, to),
      ),
      db.from("investment_reasons").select("reason").eq("attendee_id", me.id),
      db.from("investment_totals").select("*"),
      myRecallResults(me.id, state.recall_closed),
      myScreening(me, state),
    ]);
    if (totals.error) throw totals.error;
    if (myReasons.error) throw myReasons.error;

    const allocations = new Map<string, Record<string, number>>();
    for (const i of investments) allocations.set(i.attendee_id, { ...allocations.get(i.attendee_id), [i.startup_id]: i.amount });
    // finished screening = an answer to every question on their card (a
    // founder's has 8: not their own startup); when = the last one
    const cardOf = new Map(people.map((p) => [p.id, screeningIdsFor(p.startup_id)]));
    const picks = new Map<string, { n: number; at: number }>();
    for (const g of guesses) {
      if (!cardOf.get(g.attendee_id)?.includes(g.startup_id)) continue;
      const p = picks.get(g.attendee_id) ?? { n: 0, at: 0 };
      picks.set(g.attendee_id, { n: p.n + 1, at: Math.max(p.at, Date.parse(g.updated_at)) });
    }
    const asked = new Map<string, number>();
    for (const q of questions) asked.set(q.attendee_id, (asked.get(q.attendee_id) ?? 0) + 1);
    const ranking = rankStartups(
      STARTUPS.map((s) => s.id),
      totals.data.map((t) => ({ startupId: t.startup_id!, total: t.total ?? 0, investorCount: t.investor_count ?? 0 })),
    ).map((t) => ({ id: t.startupId, name: STARTUPS.find((s) => s.id === t.startupId)!.name }));

    const facts = computeWrap({
      me: me.id,
      allocations,
      ranking,
      screenedAt: new Map([...picks].filter(([id, p]) => p.n >= (cardOf.get(id)?.length ?? SCREENING_IDS.length)).map(([id, p]) => [id, p.at])),
      joinedAt: new Map(people.map((p) => [p.id, Date.parse(p.created_at)])),
      asked,
    });
    const mine = allocations.get(me.id) ?? {};
    const pick = topPick(mine, ranking);

    // Everyone's stamps, for "Full badge: only N% of the room" (an aggregate).
    const key = closedRecallKey(state.recall_closed);
    const answersBy = new Map<string, Record<string, number>>();
    for (const a of recallAnswers) answersBy.set(a.attendee_id, { ...answersBy.get(a.attendee_id), [a.question_id]: a.option_index });
    const progressOf = (id: string): StampProgress => {
      const rounds = recallResults(ROUNDS, state.recall_closed, answersBy.get(id) ?? {}, key);
      return {
        screened: picks.get(id)?.n ?? 0,
        screeningTotal: cardOf.get(id)?.length ?? SCREENING_IDS.length,
        recallBonus: rounds.reduce((sum, r) => sum + r.bonus, 0),
        perfectRounds: rounds.filter((r) => r.score === 3).length,
        asked: asked.get(id) ?? 0,
        invested: allocations.has(id),
        // Sharp Eye is a bonus stamp, outside the full badge: only mine is needed.
        screeningCorrect: id === me.id ? (screening?.correct ?? null) : null,
      };
    };

    return ok({
      revealed: true,
      facts,
      topPick: pick ? { name: ranking.find((r) => r.id === pick)!.name, amount: mine[pick], color: STARTUPS.find((s) => s.id === pick)!.color } : null,
      fund: personalBudget(results, screening?.bonus),
      persona: investorPersona(mine, ranking, myReasons.data.map((r) => r.reason as InvestReason)),
      stamps: stampSummary(progressOf(me.id), people.map((p) => progressOf(p.id))),
    });
  });
}
