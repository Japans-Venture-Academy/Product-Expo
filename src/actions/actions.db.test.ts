import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import * as adminActions from "@/actions/admin";
import {
  getCard,
  getCardQuestions,
  getMatches,
  getMe,
  getMyCard,
  getMyGroup,
  getMyProgress,
  registerAttendee,
  setShowInMatches,
} from "@/actions/attendee";
import { getMyGuesses, getQuizResults, submitGuess } from "@/actions/guess";
import { getBriefs, getInvestingResults, getMyInvestments, getMyWrap, setInvestReason, submitInvestments } from "@/actions/invest";
import { askQuestion } from "@/actions/qa";
import { getMyRecallResults, submitRecallAnswer } from "@/actions/recall";
import { ANSWERS, RECALL_ANSWERS, SCREENING_ANSWERS } from "@/content/answers.server";
import { BRIEFS } from "@/content/briefs.server";
import { SCREENING_IDS, STARTUPS } from "@/content/startups";
import { TIMELINE } from "@/content/timeline";
import { BUDGET } from "@/lib/constants";
import { admin, insertAttendee, resetDb, setState } from "@/test/db";

// Server-action tests (plan "Verification"). The actions run for real against
// the local Supabase; only Next's cookie store is replaced by a Map.

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
}));

const EVENT_CODE = "JVA-TEST";

const registration = {
  eventCode: EVENT_CODE,
  name: "Aiko",
  role: "student",
  organization: "Keio",
  sectors: ["AI", "Fintech"],
  instagram: "@aiko.t",
  linkedin: "https://www.linkedin.com/in/aiko",
  startupId: "",
  email: "Aiko@Gmail.com",
};

async function register(overrides: Record<string, unknown> = {}): Promise<string> {
  const r = await registerAttendee({ ...registration, ...overrides });
  if (!r.ok) throw new Error(`register failed: ${r.code}`);
  return r.data.deviceToken;
}

async function loginAdmin() {
  const r = await adminActions.adminLogin(process.env.ADMIN_PASSWORD!);
  expect(r.ok).toBe(true);
}

beforeEach(async () => {
  jar.clear();
  vi.stubEnv("EVENT_CODE", EVENT_CODE);
  await resetDb();
  await setState({ registration_open: true });
});

describe("registration", () => {
  it("returns a device token and stores validated fields", async () => {
    const token = await register();
    const { data } = await admin.from("attendees").select("instagram, linkedin, email, show_in_matches, device_token").single();
    expect(data).toEqual({
      instagram: "aiko.t",
      linkedin: "https://www.linkedin.com/in/aiko",
      email: "aiko@gmail.com",
      show_in_matches: false,
      device_token: token,
    });
  });

  it("requires an email", async () => {
    const r = await registerAttendee({ ...registration, email: "" });
    expect(r).toMatchObject({ ok: false, code: "INVALID_INPUT" });
    expect(!r.ok && r.fieldErrors?.email).toBeTruthy();
  });

  it("rejects a javascript: LinkedIn link and a non-linkedin host (R3)", async () => {
    for (const linkedin of ["javascript:alert(1)", "http://linkedin.com/in/a", "https://evillinkedin.com/in/a"]) {
      const r = await registerAttendee({ ...registration, linkedin });
      expect(r).toMatchObject({ ok: false, code: "INVALID_INPUT" });
      expect(!r.ok && r.fieldErrors?.linkedin).toBeTruthy();
    }
    expect((await admin.from("attendees").select("*", { count: "exact", head: true })).count).toBe(0);
  });

  it("needs the event code: wrong or missing is refused, any letter case is accepted (F2)", async () => {
    for (const eventCode of ["WRONG", "", undefined, 42]) {
      const r = await registerAttendee({ ...registration, eventCode });
      expect(r).toMatchObject({ ok: false, code: "INVALID_EVENT_CODE" });
      expect(!r.ok && r.fieldErrors?.eventCode).toBeTruthy();
    }
    expect((await admin.from("attendees").select("*", { count: "exact", head: true })).count).toBe(0);
    expect((await registerAttendee({ ...registration, eventCode: "  jva-test " })).ok).toBe(true);
  });

  it("is refused while registration_open is off, and when EVENT_CODE is not set (F2)", async () => {
    await setState({ registration_open: false });
    expect(await registerAttendee(registration)).toMatchObject({ ok: false, code: "REGISTRATION_CLOSED" });
    await setState({ registration_open: true });
    vi.stubEnv("EVENT_CODE", "");
    expect(await registerAttendee({ ...registration, eventCode: "" })).toMatchObject({ ok: false, code: "INVALID_EVENT_CODE" });
    expect((await admin.from("attendees").select("*", { count: "exact", head: true })).count).toBe(0);
  });

  it("refuses registration beyond MAX_ATTENDEES (R6)", async () => {
    vi.stubEnv("MAX_ATTENDEES", "2");
    await register();
    await register();
    expect(await registerAttendee(registration)).toMatchObject({ ok: false, code: "REGISTRATION_FULL" });
    vi.unstubAllEnvs();
  });
});

describe("identity (R4/R5)", () => {
  it.each([randomUUID(), "not-a-uuid", "", null])("returns UNKNOWN_ATTENDEE for token %s", async (token) => {
    expect(await getMe(token as string)).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
    expect(await submitGuess(token as string, "aeruba", 0)).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
  });

  it("returns UNKNOWN_ATTENDEE after the admin deletes the attendee", async () => {
    const token = await register();
    expect((await getMe(token)).ok).toBe(true);
    await admin.from("attendees").delete().eq("device_token", token);
    expect(await getMe(token)).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
  });

  it("recommends the internship with the most sector overlap", async () => {
    // Aeruba and WEARÉ share 1 sector, CommuMate shares 2.
    const token = await register({ sectors: ["Healthtech", "Consumer"] });
    const r = await getMe(token);
    expect(r.ok && r.data.internship?.id).toBe("commumate-booth");
  });
});

describe("guessing", () => {
  it("is rejected while closed and accepted while open", async () => {
    const token = await register();
    expect(await submitGuess(token, "aeruba", 1)).toMatchObject({ ok: false, code: "GUESSING_CLOSED" });
    await setState({ guessing_open: true });
    expect(await submitGuess(token, "aeruba", 1)).toEqual({ ok: true, data: null });
    expect(await submitGuess(token, "aeruba", 2)).toEqual({ ok: true, data: null });
    expect(await getMyGuesses(token)).toEqual({ ok: true, data: { picks: { aeruba: 2 }, ownStartupId: null } });
    await setState({ guessing_open: false });
    expect(await submitGuess(token, "commumate", 0)).toMatchObject({ ok: false, code: "GUESSING_CLOSED" });
  });

  it("rejects unknown questions and option indexes", async () => {
    const token = await register();
    await setState({ guessing_open: true });
    expect(await submitGuess(token, "nope", 0)).toMatchObject({ code: "INVALID_INPUT" });
    expect(await submitGuess(token, "aeruba", 3)).toMatchObject({ code: "INVALID_INPUT" });
    // A recall question is not a screening question.
    expect(await submitGuess(token, "aeruba-q1", 0)).toMatchObject({ code: "INVALID_INPUT" });
  });

  it("never lets founders screen their own startup, and counts them out of 8 (2026-12-14)", async () => {
    const founder = await register({ name: "Kenji", role: "founder", startupId: "aeruba" });
    await setState({ guessing_open: true });
    expect(await submitGuess(founder, "aeruba", ANSWERS.aeruba)).toMatchObject({ ok: false, code: "OWN_SCREENING" });
    expect(await submitGuess(founder, "aeruba-n", 0)).toMatchObject({ ok: false, code: "OWN_SCREENING" });
    // an answer from before this rule (or slipped in another way) still never counts
    const { data: kenji } = await admin.from("attendees").select("id").eq("device_token", founder).single();
    await admin.from("guesses").insert({ attendee_id: kenji!.id, startup_id: "aeruba", option_index: ANSWERS.aeruba });
    const mine = SCREENING_IDS.filter((id) => !id.startsWith("aeruba"));
    for (const id of mine) expect(await submitGuess(founder, id, SCREENING_ANSWERS[id])).toEqual({ ok: true, data: null });

    const guesses = await getMyGuesses(founder);
    expect(guesses.ok && guesses.data.ownStartupId).toBe("aeruba");
    expect(guesses.ok && Object.keys(guesses.data.picks).sort()).toEqual([...mine].sort());
    expect(await getMyProgress(founder)).toMatchObject({ data: { screened: 8, screeningTotal: 8 } });

    await setState({ guessing_open: false });
    const inv = await getMyInvestments(founder);
    // 8/8: the top tier, as 10/10 is for everyone else
    expect(inv.ok && inv.data.screening).toEqual({ correct: 8, total: 8, bonus: 200_000 });
    expect(inv.ok && inv.data.budget).toBe(BUDGET + 200_000);
    expect(await getMyProgress(founder)).toMatchObject({ data: { screeningCorrect: 8 } });

    await setState({ quiz_revealed: true });
    const r = await getQuizResults(founder);
    expect(r.ok && r.data.revealed && r.data).toMatchObject({
      myScreeningScore: 8,
      screeningMax: 8,
      recallMax: 12,
      maxScore: 20,
    });
    expect(r.ok && r.data.revealed && Object.keys(r.data.myGuesses)).not.toContain("aeruba");
  });

  it("takes the \"Guess the number\" questions too (2026-12-11)", async () => {
    const token = await register();
    await setState({ guessing_open: true });
    expect(await submitGuess(token, "aeruba-n", 2)).toEqual({ ok: true, data: null });
    expect(await submitGuess(token, "aeruba", 0)).toEqual({ ok: true, data: null });
    expect(await getMyGuesses(token)).toEqual({ ok: true, data: { picks: { aeruba: 0, "aeruba-n": 2 }, ownStartupId: null } });
  });

  it("results before the reveal contain no correct answers; after, they score correctly", async () => {
    const token = await register();
    await setState({ guessing_open: true });
    for (const id of SCREENING_IDS) await submitGuess(token, id, SCREENING_ANSWERS[id]);
    await submitGuess(token, "aeruba", (ANSWERS.aeruba + 1) % 3); // one wrong

    const before = await getQuizResults(token);
    expect(before).toEqual({ ok: true, data: { revealed: false } });

    await setState({ guessing_open: false, quiz_revealed: true });
    const after = await getQuizResults(token);
    expect(after.ok && after.data.revealed && after.data.myScore).toBe(SCREENING_IDS.length - 1);
    expect(after.ok && after.data.revealed && after.data.answers).toEqual(SCREENING_ANSWERS);
    expect(after.ok && after.data.revealed && after.data.myRank).toBe(1);
  });
});

describe("investing", () => {
  const amounts = (a: Record<string, number>) => a;

  it("is rejected while closed", async () => {
    const token = await register();
    expect(await submitInvestments(token, amounts({ commumate: 1000 }))).toMatchObject({ ok: false, code: "INVESTING_CLOSED" });
  });

  it("rejects self-investing, over-budget and bad amounts", async () => {
    const founder = await register({ role: "founder", startupId: "aeruba" });
    await setState({ investing_open: true });
    expect(await submitInvestments(founder, amounts({ aeruba: 1000 }))).toMatchObject({ code: "SELF_INVEST" });
    expect(await submitInvestments(founder, amounts({ commumate: BUDGET, folio: 1 }))).toMatchObject({ code: "OVER_BUDGET" });
    expect(await submitInvestments(founder, amounts({ commumate: -1 }))).toMatchObject({ code: "INVALID_INPUT" });
    expect(await submitInvestments(founder, amounts({ commumate: 0.5 }))).toMatchObject({ code: "INVALID_INPUT" });
    expect(await submitInvestments(founder, amounts({ nope: 1 }))).toMatchObject({ code: "INVALID_INPUT" });
    // A zero for the own startup is fine (the form sends every field).
    expect(await submitInvestments(founder, amounts({ aeruba: 0, commumate: BUDGET }))).toEqual({ ok: true, data: null });
    expect(await getMyInvestments(founder)).toEqual({
      ok: true,
      data: { allocations: { commumate: BUDGET }, ownStartupId: "aeruba", budget: BUDGET, baseBudget: BUDGET, bonuses: [], reasons: {}, name: "Aiko", screening: null },
    });
  });

  it("two parallel submits from one attendee both succeed and one of them wins (R1)", async () => {
    const token = await register();
    await setState({ investing_open: true });
    const a = { commumate: 500_000, aeruba: 500_000 };
    const b = { folio: 1_000_000 };
    const results = await Promise.all([submitInvestments(token, a), submitInvestments(token, b)]);
    expect(results).toEqual([{ ok: true, data: null }, { ok: true, data: null }]);

    const mine = await getMyInvestments(token);
    const final = mine.ok ? mine.data.allocations : {};
    expect([a, b]).toContainEqual(final);
    expect(Object.values(final).reduce((s, n) => s + n, 0)).toBeLessThanOrEqual(BUDGET);
  });

  it("ranking is hidden until revealed, then lists every startup", async () => {
    const t1 = await register();
    const t2 = await register({ name: "Ken" });
    await setState({ investing_open: true });
    await submitInvestments(t1, { commumate: 600_000, folio: 100_000 });
    await submitInvestments(t2, { commumate: 100_000 });
    expect(await getInvestingResults()).toEqual({ ok: true, data: { revealed: false } });

    await setState({ investing_open: false, investing_revealed: true });
    const r = await getInvestingResults();
    expect(r.ok && r.data.revealed && r.data.ranking.map((x) => [x.startupId, x.total, x.investorCount]).slice(0, 2)).toEqual([
      ["commumate", 700_000, 2],
      ["folio", 100_000, 1],
    ]);
    expect(r.ok && r.data.revealed && r.data.ranking).toHaveLength(STARTUPS.length);
  });
});

describe("investment reasons (one tap, 2026-12-11)", () => {
  const myReasons = async (token: string) => {
    const r = await getMyInvestments(token);
    return r.ok ? r.data.reasons : null;
  };

  it("sets, changes and clears one reason per backed startup", async () => {
    const token = await register();
    await setState({ investing_open: true });
    expect(await setInvestReason(token, "commumate", "team")).toMatchObject({ ok: false, code: "NOT_INVESTED" });
    expect(await submitInvestments(token, { commumate: 600_000, folio: 400_000 })).toEqual({ ok: true, data: null });

    expect(await setInvestReason(token, "commumate", "team")).toEqual({ ok: true, data: null });
    expect(await setInvestReason(token, "folio", "traction")).toEqual({ ok: true, data: null });
    expect(await setInvestReason(token, "commumate", "market")).toEqual({ ok: true, data: null }); // changes, no second row
    expect(await myReasons(token)).toEqual({ commumate: "market", folio: "traction" });
    expect(await setInvestReason(token, "folio", null)).toEqual({ ok: true, data: null });
    expect(await myReasons(token)).toEqual({ commumate: "market" });
    expect((await admin.from("investment_reasons").select("*")).data).toHaveLength(1);
  });

  it("is rejected while closed, for your own startup, and with bad input", async () => {
    const founder = await register({ role: "founder", startupId: "aeruba" });
    await setState({ investing_open: true });
    await submitInvestments(founder, { commumate: BUDGET });
    expect(await setInvestReason(founder, "aeruba", "team")).toMatchObject({ code: "SELF_INVEST" });
    expect(await setInvestReason(founder, "commumate", "vibes" as never)).toMatchObject({ code: "INVALID_INPUT" });
    expect(await setInvestReason(founder, "nope", "team")).toMatchObject({ code: "INVALID_INPUT" });
    expect(await setInvestReason(randomUUID(), "commumate", "team")).toMatchObject({ code: "UNKNOWN_ATTENDEE" });
    await setState({ investing_open: false });
    expect(await setInvestReason(founder, "commumate", "team")).toMatchObject({ code: "INVESTING_CLOSED" });
    expect((await admin.from("investment_reasons").select("*")).data).toEqual([]);
  });

  it("admin sees counts only, and only for money still in that startup; reset clears them", async () => {
    const aiko = await register();
    const ken = await register({ name: "Ken" });
    const mei = await register({ name: "Mei" });
    await setState({ investing_open: true });
    await submitInvestments(aiko, { commumate: 500_000, folio: 500_000 });
    await submitInvestments(ken, { commumate: BUDGET });
    await submitInvestments(mei, { folio: BUDGET });
    await setInvestReason(aiko, "commumate", "team");
    await setInvestReason(aiko, "folio", "product");
    await setInvestReason(ken, "commumate", "team");
    await setInvestReason(mei, "folio", "impact");
    // Mei moves her money after tagging Folio: her reason no longer counts.
    await submitInvestments(mei, { weare: BUDGET });

    await loginAdmin();
    const r = await adminActions.getAdminOverview();
    const reasons = r.ok ? r.data.reasons : [];
    expect(reasons.find((x) => x.startupId === "commumate")).toEqual({
      startupId: "commumate",
      backers: 2,
      answered: 2,
      counts: { team: 2, market: 0, product: 0, traction: 0, impact: 0 },
    });
    expect(reasons.find((x) => x.startupId === "folio")).toMatchObject({ backers: 1, answered: 1, counts: { product: 1, impact: 0 } });
    expect(reasons.find((x) => x.startupId === "weare")).toMatchObject({ backers: 1, answered: 0 });
    // yen invested per startup (2026-12-15): Mei moved hers to WEARÉ
    const invested = r.ok ? r.data.invested : null;
    expect(invested?.total).toBe(3 * BUDGET);
    expect(invested?.byStartup.find((x) => x.startupId === "commumate")).toEqual({ startupId: "commumate", amount: 500_000 + BUDGET, backers: 2 });
    expect(invested?.byStartup.find((x) => x.startupId === "folio")).toEqual({ startupId: "folio", amount: 500_000, backers: 1 });
    expect(invested?.byStartup.find((x) => x.startupId === "weare")).toEqual({ startupId: "weare", amount: BUDGET, backers: 1 });
    // counts only: no names or tokens in the summary
    const summary = JSON.stringify(reasons);
    for (const s of [aiko, ken, mei, "Aiko", "Ken", "Mei"]) expect(summary).not.toContain(s);

    await resetDb();
    expect((await admin.from("investment_reasons").select("*")).data).toEqual([]);
  });
});

// Answer every question of one round, with `wrong` of them wrong.
async function answerRound(token: string, startupId: "aeruba" | "commumate" | "folio" | "weare", wrong = 0) {
  const startup = STARTUPS.find((s) => s.id === startupId)!;
  for (const [n, q] of startup.recall.entries()) {
    const right = RECALL_ANSWERS[q.id];
    expect(await submitRecallAnswer(token, q.id, n < wrong ? (right + 1) % 3 : right)).toEqual({ ok: true, data: null });
  }
}

describe("investment briefs (2026-12-11)", () => {
  it("are sent only once guessing is closed and investing is open or revealed", async () => {
    const token = await register();
    const off = { ok: true, data: { available: false } };
    expect(await getBriefs(token)).toEqual(off); // before investing
    await setState({ guessing_open: true, investing_open: true });
    expect(await getBriefs(token)).toEqual(off); // screening could still be answered
    await setState({ guessing_open: false, investing_open: true });
    expect(await getBriefs(token)).toEqual({ ok: true, data: { available: true, briefs: BRIEFS } });
    await setState({ investing_open: false });
    expect(await getBriefs(token)).toEqual(off); // closed, not revealed yet
    await setState({ investing_revealed: true });
    expect((await getBriefs(token)).ok && (await getBriefs(token))).toMatchObject({ data: { available: true } });
    expect(await getBriefs(randomUUID())).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
  });
});

describe("recall rounds (F3)", () => {
  it("answers are accepted only while that startup's round is open, can change, and founders can't answer their own", async () => {
    const aiko = await register();
    const founder = await register({ name: "Kenji", role: "founder", startupId: "aeruba" });
    expect(await submitRecallAnswer(aiko, "aeruba-q1", 1)).toMatchObject({ ok: false, code: "RECALL_CLOSED" });

    await loginAdmin();
    expect(await adminActions.openRecallRound("aeruba")).toEqual({ ok: true, data: null });
    const { data: state } = await admin.from("event_state").select("recall_round, announcement, announcement_seq").single();
    expect(state).toEqual({ recall_round: "aeruba", announcement: "Recall round: Aeruba, 60 seconds!", announcement_seq: 1 });

    expect(await submitRecallAnswer(aiko, "aeruba-q1", 0)).toEqual({ ok: true, data: null });
    expect(await submitRecallAnswer(aiko, "aeruba-q1", 2)).toEqual({ ok: true, data: null });
    expect(await submitRecallAnswer(aiko, "commumate-q1", 0)).toMatchObject({ code: "RECALL_CLOSED" });
    expect(await submitRecallAnswer(aiko, "nope", 0)).toMatchObject({ code: "INVALID_INPUT" });
    expect(await submitRecallAnswer(aiko, "aeruba-q2", 3)).toMatchObject({ code: "INVALID_INPUT" });
    expect(await submitRecallAnswer(founder, "aeruba-q1", 0)).toMatchObject({ code: "OWN_ROUND" });

    // While the round is open: my own picks only, never the correct answers.
    const open = await getMyRecallResults(aiko);
    expect(open).toEqual({
      ok: true,
      data: { ownStartupId: null, openRound: { startupId: "aeruba", myAnswers: { "aeruba-q1": 2 } }, rounds: [], totalBonus: 0 },
    });
    expect(JSON.stringify(open)).not.toContain("correct");

    expect(await adminActions.closeRecallRound()).toEqual({ ok: true, data: null });
    expect(await submitRecallAnswer(aiko, "aeruba-q1", 1)).toMatchObject({ code: "RECALL_CLOSED" });
    const closed = await getMyRecallResults(aiko);
    expect(closed.ok && closed.data.openRound).toBeNull();
    expect(closed.ok && closed.data.rounds).toEqual([
      {
        startupId: "aeruba",
        score: RECALL_ANSWERS["aeruba-q1"] === 2 ? 1 : 0,
        bonus: RECALL_ANSWERS["aeruba-q1"] === 2 ? 50_000 : 0,
        myAnswers: { "aeruba-q1": 2 },
        correct: { "aeruba-q1": RECALL_ANSWERS["aeruba-q1"], "aeruba-q2": RECALL_ANSWERS["aeruba-q2"], "aeruba-q3": RECALL_ANSWERS["aeruba-q3"] },
      },
    ]);
  });

  it("one round at a time, closed is final, and recall and investing never overlap", async () => {
    await loginAdmin();
    expect(await adminActions.openRecallRound("nope")).toMatchObject({ code: "INVALID_INPUT" });
    expect(await adminActions.closeRecallRound()).toMatchObject({ code: "NO_RECALL_ROUND" });
    expect(await adminActions.openRecallRound("aeruba")).toEqual({ ok: true, data: null });
    expect(await adminActions.openRecallRound("commumate")).toMatchObject({ code: "RECALL_ROUND_OPEN" });
    expect(await adminActions.setPhase("investing_open", true)).toMatchObject({ code: "RECALL_ROUND_OPEN" });

    expect(await adminActions.closeRecallRound()).toEqual({ ok: true, data: null });
    const { data } = await admin.from("event_state").select("recall_round, recall_closed, investing_open").single();
    expect(data).toEqual({ recall_round: null, recall_closed: ["aeruba"], investing_open: false });
    expect(await adminActions.closeRecallRound()).toMatchObject({ code: "NO_RECALL_ROUND" });
    expect(await adminActions.openRecallRound("aeruba")).toMatchObject({ code: "RECALL_ALREADY_CLOSED" });

    expect(await adminActions.setPhase("investing_open", true)).toEqual({ ok: true, data: null });
    expect(await adminActions.openRecallRound("commumate")).toMatchObject({ code: "INVESTING_OPEN" });
  });

  it("personal budget = ¥1M + bonus of closed rounds only; investing over it is rejected", async () => {
    const aiko = await register();
    const ken = await register({ name: "Ken" });
    await loginAdmin();

    await adminActions.openRecallRound("aeruba");
    await answerRound(aiko, "aeruba"); // 3/3 → +200k
    await adminActions.closeRecallRound();
    await adminActions.openRecallRound("commumate");
    await answerRound(aiko, "commumate", 1); // 2/3 → +100k, but not closed yet

    const whileOpen = await getMyInvestments(aiko);
    expect(whileOpen.ok && whileOpen.data.budget).toBe(BUDGET + 200_000);

    await adminActions.closeRecallRound();
    const mine = await getMyInvestments(aiko);
    expect(mine.ok && mine.data).toMatchObject({
      budget: BUDGET + 300_000,
      baseBudget: BUDGET,
      bonuses: [
        { startupId: "aeruba", score: 3, bonus: 200_000 },
        { startupId: "commumate", score: 2, bonus: 100_000 },
      ],
    });
    const recall = await getMyRecallResults(aiko);
    expect(recall.ok && recall.data.totalBonus).toBe(300_000);

    await adminActions.setPhase("investing_open", true);
    expect(await submitInvestments(aiko, { folio: BUDGET + 300_001 })).toMatchObject({ code: "OVER_BUDGET" });
    expect(await submitInvestments(aiko, { folio: BUDGET + 300_000 })).toEqual({ ok: true, data: null });
    expect(await submitInvestments(ken, { folio: BUDGET + 1 })).toMatchObject({ code: "OVER_BUDGET" });
    expect(await submitInvestments(ken, { folio: BUDGET })).toEqual({ ok: true, data: null });
  });

  it("the leaderboard adds recall answers of closed rounds to the screening score", async () => {
    const aiko = await register();
    const ken = await register({ name: "Ken" });
    await loginAdmin();
    await setState({ guessing_open: true });
    for (const id of SCREENING_IDS) {
      await submitGuess(aiko, id, SCREENING_ANSWERS[id]);
      await submitGuess(ken, id, SCREENING_ANSWERS[id]);
    }
    await setState({ guessing_open: false });
    await adminActions.openRecallRound("aeruba");
    await answerRound(aiko, "aeruba");
    await adminActions.closeRecallRound();
    await adminActions.openRecallRound("commumate");
    await answerRound(ken, "commumate"); // still open: must not count

    await setState({ quiz_revealed: true });
    const r = await getQuizResults(aiko);
    expect(r.ok && r.data.revealed && r.data).toMatchObject({
      myScore: SCREENING_IDS.length + 3,
      myScreeningScore: SCREENING_IDS.length,
      myRecallScore: 3,
      screeningMax: 10,
      recallMax: 15,
      maxScore: 25,
      myRank: 1,
    });
    expect(r.ok && r.data.revealed && r.data.leaderboard.map((row) => [row.name, row.score])).toEqual([
      ["Aiko", SCREENING_IDS.length + 3],
      ["Ken", SCREENING_IDS.length],
    ]);
  });
});

describe("Q&A", () => {
  it("only accepts questions while Q&A is open, tagged with the current pitch", async () => {
    const token = await register();
    expect(await askQuestion(token, "How do you make money?")).toMatchObject({ code: "QA_CLOSED" });
    await setState({ qa_open: true, current_pitch: "folio" });
    expect(await askQuestion(token, "  How do you make money?  ")).toEqual({ ok: true, data: null });
    expect(await askQuestion(token, "")).toMatchObject({ code: "INVALID_INPUT" });
    const { data } = await admin.from("questions").select("startup_id, body");
    expect(data).toEqual([{ startup_id: "folio", body: "How do you make money?" }]);
  });

  it("keeps one copy of a question sent twice in a row (double tap), 2026-12-14", async () => {
    const token = await register();
    await setState({ qa_open: true, current_pitch: "folio" });
    expect(await askQuestion(token, "Who pays?")).toEqual({ ok: true, data: null });
    expect(await askQuestion(token, "Who pays?")).toEqual({ ok: true, data: null });
    expect(await askQuestion(token, "And how much?")).toEqual({ ok: true, data: null });
    await setState({ current_pitch: "aeruba" });
    expect(await askQuestion(token, "And how much?")).toEqual({ ok: true, data: null });
    const { count } = await admin.from("questions").select("*", { count: "exact", head: true });
    expect(count).toBe(3);
  });
});

describe("dashboard stamps", () => {
  it("counts only my own progress, and recall only for closed rounds", async () => {
    const aiko = await register();
    const ken = await register({ name: "Ken" });
    expect(await getMyProgress(aiko)).toEqual({
      ok: true,
      data: { screened: 0, screeningTotal: SCREENING_IDS.length, recallRounds: 0, recallBonus: 0, perfectRounds: 0, asked: 0, invested: false, screeningCorrect: null },
    });

    await setState({ guessing_open: true });
    await submitGuess(aiko, STARTUPS[0].id, 0);
    await submitGuess(aiko, STARTUPS[1].id, 1);
    await submitGuess(ken, STARTUPS[0].id, 0);
    await setState({ guessing_open: false, qa_open: true, current_pitch: "folio" });
    await askQuestion(aiko, "How do you make money?");
    await loginAdmin();
    await adminActions.openRecallRound("aeruba");
    await answerRound(aiko, "aeruba"); // 3/3
    expect(await getMyProgress(aiko)).toMatchObject({ data: { recallRounds: 0, recallBonus: 0 } }); // round still open
    await adminActions.closeRecallRound();
    await adminActions.setPhase("investing_open", true);
    await submitInvestments(aiko, { folio: 100_000 });

    expect(await getMyProgress(aiko)).toEqual({
      ok: true,
      data: {
        screened: 2,
        screeningTotal: SCREENING_IDS.length,
        recallRounds: 1,
        recallBonus: 200_000,
        perfectRounds: 1,
        asked: 1,
        invested: true,
        // Deal Screening is closed: the count of right answers, for Sharp Eye
        screeningCorrect: Number(SCREENING_ANSWERS[STARTUPS[0].id] === 0) + Number(SCREENING_ANSWERS[STARTUPS[1].id] === 1),
      },
    });
    expect(await getMyProgress(ken)).toMatchObject({ data: { screened: 1, asked: 0, invested: false, perfectRounds: 0 } });
    expect(await getMyProgress(randomUUID())).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
  });
});

describe("Deal Screening bonus (2026-12-11)", () => {
  it("adds to the fund by tier once screening is closed, sending only the count", async () => {
    const aiko = await register();
    const ken = await register({ name: "Ken" });
    const mei = await register({ name: "Mei" });
    await setState({ guessing_open: true });
    const wrong = (id: string) => (SCREENING_ANSWERS[id] + 1) % 3;
    for (const [i, id] of SCREENING_IDS.entries()) {
      await submitGuess(aiko, id, SCREENING_ANSWERS[id]); // 10/10
      await submitGuess(ken, id, i < 8 ? SCREENING_ANSWERS[id] : wrong(id)); // 8/10
      await submitGuess(mei, id, i < 4 ? SCREENING_ANSWERS[id] : wrong(id)); // 4/10
    }
    // Still open: answers can change, so no bonus and nothing about them yet.
    const whileOpen = await getMyInvestments(aiko);
    expect(whileOpen.ok && whileOpen.data).toMatchObject({ budget: BUDGET, screening: null });
    expect(await getMyProgress(aiko)).toMatchObject({ data: { screeningCorrect: null } });

    await setState({ guessing_open: false });
    for (const [token, correct, bonus] of [
      [aiko, 10, 200_000],
      [ken, 8, 100_000],
      [mei, 4, 0],
    ] as const) {
      const r = await getMyInvestments(token);
      expect(r.ok && r.data.budget).toBe(BUDGET + bonus);
      // the count and the bonus only: which answers were right waits for the reveal
      expect(r.ok && r.data.screening).toEqual({ correct, total: SCREENING_IDS.length, bonus });
      expect(await getMyProgress(token)).toMatchObject({ data: { screeningCorrect: correct } });
    }

    await loginAdmin();
    expect(await adminActions.setPhase("investing_open", true)).toEqual({ ok: true, data: null });
    expect(await submitInvestments(aiko, { folio: BUDGET + 200_001 })).toMatchObject({ code: "OVER_BUDGET" });
    expect(await submitInvestments(aiko, { folio: BUDGET + 200_000 })).toEqual({ ok: true, data: null });
    expect(await submitInvestments(mei, { folio: BUDGET + 50_000 })).toMatchObject({ code: "OVER_BUDGET" });
  });

  it("never has Deal Screening and investing open together, so the bonus can't change while investing", async () => {
    await loginAdmin();
    expect(await adminActions.setPhase("guessing_open", true)).toEqual({ ok: true, data: null });
    expect(await adminActions.setPhase("investing_open", true)).toMatchObject({ code: "SCREENING_OPEN" });
    expect(await adminActions.setPhase("guessing_open", false)).toEqual({ ok: true, data: null });
    expect(await adminActions.setPhase("investing_open", true)).toEqual({ ok: true, data: null });
    expect(await adminActions.setPhase("guessing_open", true)).toMatchObject({ code: "INVESTING_OPEN" });
    const { data } = await admin.from("event_state").select("guessing_open, investing_open").single();
    expect(data).toEqual({ guessing_open: false, investing_open: true });
  });

  it("never reveals answers or results while phones can still change them (2026-12-14)", async () => {
    await loginAdmin();
    expect(await adminActions.setPhase("guessing_open", true)).toEqual({ ok: true, data: null });
    expect(await adminActions.setPhase("quiz_revealed", true)).toMatchObject({ code: "SCREENING_OPEN" });
    expect(await adminActions.setPhase("guessing_open", false)).toEqual({ ok: true, data: null });
    expect(await adminActions.setPhase("quiz_revealed", true)).toEqual({ ok: true, data: null });
    expect(await adminActions.setPhase("guessing_open", true)).toMatchObject({ code: "ANSWERS_OUT" });

    expect(await adminActions.setPhase("investing_open", true)).toEqual({ ok: true, data: null });
    expect(await adminActions.setPhase("investing_revealed", true)).toMatchObject({ code: "INVESTING_OPEN" });
    expect(await adminActions.setPhase("investing_open", false)).toEqual({ ok: true, data: null });
    expect(await adminActions.setPhase("investing_revealed", true)).toEqual({ ok: true, data: null });
    expect(await adminActions.setPhase("investing_open", true)).toMatchObject({ code: "RESULTS_OUT" });

    const { data } = await admin.from("event_state").select("guessing_open, quiz_revealed, investing_open, investing_revealed").single();
    expect(data).toEqual({ guessing_open: false, quiz_revealed: true, investing_open: false, investing_revealed: true });
  });
});

describe("Expo Wrapped", () => {
  it("is hidden until the investing reveal, then compares me with the room without naming anyone", async () => {
    const aiko = await register();
    const ken = await register({ name: "Ken" });
    const mei = await register({ name: "Mei" });
    await setState({ investing_open: true });
    expect(await submitInvestments(aiko, { commumate: 900_000, folio: 100_000 })).toEqual({ ok: true, data: null });
    expect(await submitInvestments(ken, { commumate: 500_000, weare: 500_000 })).toEqual({ ok: true, data: null });
    expect(await submitInvestments(mei, { aeruba: 400_000, folio: 300_000, weare: 300_000 })).toEqual({ ok: true, data: null });
    expect(await getMyWrap(aiko)).toEqual({ ok: true, data: { revealed: false } });

    await setState({ investing_open: false, investing_revealed: true });
    const r = await getMyWrap(aiko);
    expect(r.ok && r.data.revealed && r.data).toMatchObject({ topPick: { name: "CommuMate", amount: 900_000 }, fund: BUDGET });
    expect(r.ok && r.data.revealed && r.data.facts.find((f) => f.id === "decisive")).toMatchObject({ big: "100%" });
    expect(r.ok && r.data.revealed && r.data.facts.find((f) => f.id === "winner")).toMatchObject({ big: "CommuMate" });
    // investor type (90% in one: a Sniper) and stamps: nobody here has the full badge
    expect(r.ok && r.data.revealed && r.data.persona).toMatchObject({ id: "sniper", title: "The Sniper" });
    expect(r.ok && r.data.revealed && r.data.stamps).toEqual({ earned: ["joined", "invested"], fullPct: 0 });
    expect(r.ok && r.data.revealed && r.data.topPick?.color).toBe(STARTUPS.find((s) => s.id === "commumate")!.color);
    const text = JSON.stringify(r);
    for (const other of ["Ken", "Mei"]) expect(text).not.toContain(other);
    const { data: ids } = await admin.from("attendees").select("id, device_token");
    for (const row of ids!) {
      expect(text).not.toContain(row.id);
      expect(text).not.toContain(row.device_token);
    }
    expect(await getMyWrap(randomUUID())).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
  });
});

describe("admin actions", () => {
  it("every admin action is rejected without the cookie", async () => {
    const calls = [
      adminActions.getAdminOverview(),
      adminActions.setPhase("investing_open", true),
      adminActions.setCurrentPitch("aeruba"),
      adminActions.postAnnouncement("hi"),
      adminActions.deleteAttendee(randomUUID()),
      adminActions.setQuestionStarred(1, true),
      adminActions.formGroupsAction(),
      adminActions.resetEvent("RESET"),
      adminActions.openRecallRound("aeruba"),
      adminActions.closeRecallRound(),
      adminActions.setTimeline(2),
    ];
    for (const r of await Promise.all(calls)) expect(r).toMatchObject({ ok: false, code: "UNAUTHORIZED" });
    const { data } = await admin.from("event_state").select("investing_open, current_pitch, announcement_seq, recall_round, timeline_now").single();
    expect(data).toEqual({ investing_open: false, current_pitch: null, announcement_seq: 0, recall_round: null, timeline_now: null });
  });

  it("rejects a wrong password and a forged cookie", async () => {
    expect(await adminActions.adminLogin("wrong")).toMatchObject({ code: "UNAUTHORIZED" });
    jar.set("jva_admin", "forged-value");
    expect(await adminActions.setPhase("investing_open", true)).toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("never sends the event code in admin payloads, only whether it is set (F2/F5)", async () => {
    expect(JSON.stringify(await adminActions.getAdminOverview())).not.toContain(EVENT_CODE);
    await loginAdmin();
    const r = await adminActions.getAdminOverview();
    expect(r.ok && r.data.eventCodeSet).toBe(true);
    expect(JSON.stringify(r)).not.toContain(EVENT_CODE);
    expect(await adminActions.setPhase("registration_open", false)).toEqual({ ok: true, data: null });
    expect(await registerAttendee(registration)).toMatchObject({ code: "REGISTRATION_CLOSED" });
  });

  it("works with a valid session: phases, pitch, announcements", async () => {
    await loginAdmin();
    expect(await adminActions.setPhase("guessing_open", true)).toEqual({ ok: true, data: null });
    expect(await adminActions.setCurrentPitch("commumate")).toEqual({ ok: true, data: null });
    expect(await adminActions.setCurrentPitch("nope")).toMatchObject({ code: "INVALID_INPUT" });
    expect(await adminActions.postAnnouncement("Break time")).toEqual({ ok: true, data: null });
    const { data } = await admin.from("event_state").select("guessing_open, current_pitch, announcement, announcement_seq").single();
    expect(data).toEqual({ guessing_open: true, current_pitch: "commumate", announcement: "Break time", announcement_seq: 1 });
  });

  it("moves the phones' timeline: an item index, null (not started) or one past the end (over)", async () => {
    await loginAdmin();
    expect(await adminActions.setTimeline(2)).toEqual({ ok: true, data: null });
    expect((await admin.from("event_state").select("timeline_now").single()).data).toEqual({ timeline_now: 2 });
    for (const bad of [-1, 1.5, TIMELINE.length + 1, NaN]) expect(await adminActions.setTimeline(bad)).toMatchObject({ code: "INVALID_INPUT" });
    expect(await adminActions.setTimeline(TIMELINE.length)).toEqual({ ok: true, data: null });
    expect(await adminActions.setTimeline(null)).toEqual({ ok: true, data: null });
    expect((await admin.from("event_state").select("timeline_now").single()).data).toEqual({ timeline_now: null });
  });

  it("resetEvent requires typing RESET", async () => {
    await loginAdmin();
    await register();
    expect(await adminActions.resetEvent("reset")).toMatchObject({ code: "INVALID_INPUT" });
    expect(await adminActions.resetEvent("RESET")).toEqual({ ok: true, data: null });
    expect((await admin.from("attendees").select("*", { count: "exact", head: true })).count).toBe(0);
  });
});

describe("groups (R7) and token privacy (R5)", () => {
  it("forms balanced groups, locks them after reveal, places late registrants", async () => {
    await loginAdmin();
    const tokens: string[] = [];
    for (let i = 0; i < 25; i++) tokens.push(await register({ name: `Person ${i}`, sectors: [i % 2 ? "AI" : "Climate"] }));

    const formed = await adminActions.formGroupsAction();
    expect(formed).toEqual({ ok: true, data: { groups: 2, attendees: 25 } });

    expect(await getMyGroup(tokens[0])).toEqual({ ok: true, data: { revealed: false } });
    expect(await adminActions.setPhase("groups_revealed", true)).toEqual({ ok: true, data: null });
    expect(await adminActions.formGroupsAction()).toMatchObject({ code: "GROUPS_LOCKED" });
    expect(await adminActions.setPhase("groups_revealed", false)).toMatchObject({ code: "GROUPS_LOCKED" });

    const late = await register({ name: "Late Comer" });
    const { data: lateRow } = await admin.from("attendees").select("group_index").eq("device_token", late).single();
    expect(lateRow!.group_index).not.toBeNull();

    const { data: all } = await admin.from("attendees").select("group_index");
    const sizes = [0, 1].map((g) => all!.filter((a) => a.group_index === g).length);
    expect(Math.abs(sizes[0] - sizes[1])).toBeLessThanOrEqual(1);

    const group = await getMyGroup(late);
    expect(group.ok && group.data.revealed && group.data.members.some((m) => m.isMe && m.name === "Late Comer")).toBe(true);
    expect(group.ok && group.data.revealed && group.data.starters.length).toBeGreaterThan(0);
  });

  it("group, results and admin payloads never contain device tokens", async () => {
    await loginAdmin();
    const tokens = [await register(), await register({ name: "Ken" }), await register({ name: "Mei" })];
    await setState({ guessing_open: true });
    for (const t of tokens) await submitGuess(t, "commumate", 0);
    await adminActions.formGroupsAction();
    await setState({ guessing_open: false, quiz_revealed: true, groups_revealed: true });

    const payloads = JSON.stringify([
      await getMyGroup(tokens[0]),
      await getMatches(tokens[0]),
      await getQuizResults(tokens[0]),
      await getBriefs(tokens[0]),
      await adminActions.getAdminOverview(),
    ]);
    for (const t of tokens) expect(payloads).not.toContain(t);
    expect(payloads).not.toContain("device_token");
  });
});

describe("meet your match", () => {
  it("lists only people who opted in, never yourself, most in common first", async () => {
    const me = await register({ name: "Aiko", sectors: ["AI", "Fintech"], lookingFor: ["internship"], showInMatches: true });
    await register({ name: "Hidden", sectors: ["AI", "Fintech"], email: "hidden@x.io" });
    await register({ name: "Ben", sectors: ["Climate"], showInMatches: true, email: "ben@x.io" });
    await register({ name: "Cy", sectors: ["AI"], lookingFor: ["internship"], intro: "Hiring interns", showInMatches: true, email: "cy@x.io" });

    const r = await getMatches(me);
    if (!r.ok || !r.data.visible) throw new Error("expected the list");
    expect(r.data.matches.map((m) => m.name)).toEqual(["Cy", "Ben"]);
    expect(r.data.matches[0]).toEqual({
      name: "Cy",
      role: "student",
      organization: "Keio",
      sectors: ["AI"],
      sharedSectors: ["AI"],
      lookingFor: ["internship"],
      sharedGoals: ["internship"],
      intro: "Hiring interns",
      instagram: "aiko.t",
      linkedin: "https://www.linkedin.com/in/aiko",
    });
  });

  it("never sends emails, ids or tokens to phones", async () => {
    const me = await register({ showInMatches: true });
    const other = await register({ name: "Ken", email: "ken.secret@x.io", showInMatches: true });
    const payload = JSON.stringify(await getMatches(me));
    expect(payload).toContain("Ken");
    for (const secret of ["ken.secret@x.io", "aiko@gmail.com", me, other, "device_token", "email", '"id"']) {
      expect(payload).not.toContain(secret);
    }
    const { data } = await admin.from("attendees").select("id");
    for (const { id } of data ?? []) expect(payload).not.toContain(id);
  });

  it("shows someone who is hidden only how many people are listed, never who", async () => {
    const me = await register();
    await register({ name: "Ken", email: "ken@x.io", showInMatches: true });
    await register({ name: "Mei", email: "mei@x.io" });
    expect(await getMatches(me)).toEqual({ ok: true, data: { visible: false, listed: 1 } });

    await setShowInMatches(me, true);
    expect(await getMatches(me)).toMatchObject({ ok: true, data: { visible: true, matches: [{ name: "Ken" }] } });
    await setShowInMatches(me, false);
    expect(JSON.stringify(await getMatches(me))).not.toContain("Ken");
  });

  it("lets you switch yourself on and off, and checks the token and input", async () => {
    const me = await register();
    const viewer = await register({ name: "Mei", email: "mei@x.io", showInMatches: true });
    const names = async () => {
      const r = await getMatches(viewer);
      return r.ok && r.data.visible ? r.data.matches.map((m) => m.name) : null;
    };
    expect(await names()).toEqual([]);
    expect(await setShowInMatches(me, true)).toEqual({ ok: true, data: null });
    expect(await names()).toEqual(["Aiko"]);
    expect(await setShowInMatches(me, false)).toEqual({ ok: true, data: null });
    expect(await names()).toEqual([]);

    expect(await setShowInMatches(me, "yes")).toMatchObject({ ok: false, code: "INVALID_INPUT" });
    expect(await setShowInMatches(randomUUID(), true)).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
    expect(await getMatches(randomUUID())).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
  });
});

describe("QR contact cards", () => {
  async function cardIdOf(token: string): Promise<string> {
    const r = await getMyCard(token);
    if (!r.ok) throw new Error(`getMyCard failed: ${r.code}`);
    return r.data.cardId;
  }

  it("gives each attendee their own public card id, separate from the device token", async () => {
    const aiko = await register();
    const ken = await register({ name: "Ken", email: "ken@x.io", instagram: "", linkedin: "" });
    const { data } = await admin.from("attendees").select("id, device_token, card_id").order("name");

    expect(await getMyCard(aiko)).toEqual({ ok: true, data: { cardId: data![0].card_id, hasLinks: true } });
    expect(await getMyCard(ken)).toEqual({ ok: true, data: { cardId: data![1].card_id, hasLinks: false } });
    for (const row of data!) {
      expect(row.card_id).not.toBe(row.device_token);
      expect(row.card_id).not.toBe(row.id);
    }
    expect(await getMyCard(randomUUID())).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
  });

  it("opens for anyone with the card id and shows only public fields", async () => {
    const token = await register({ intro: "CS student building a study app", startupId: "" });
    const cardId = await cardIdOf(token);

    const r = await getCard(cardId);
    expect(r).toEqual({
      ok: true,
      data: {
        name: "Aiko",
        role: "student",
        organization: "Keio",
        startupName: null,
        intro: "CS student building a study app",
        instagram: "aiko.t",
        linkedin: "https://www.linkedin.com/in/aiko",
      },
    });
    const { data } = await admin.from("attendees").select("id").single();
    const payload = JSON.stringify(r);
    for (const secret of [token, data!.id, cardId, "aiko@gmail.com", "device_token", "email"]) {
      expect(payload).not.toContain(secret);
    }
  });

  it("refuses unknown, malformed and deleted cards, and device tokens used as card ids", async () => {
    const token = await register();
    const cardId = await cardIdOf(token);
    for (const bad of [randomUUID(), "not-a-uuid", "", token]) {
      expect(await getCard(bad)).toMatchObject({ ok: false, code: "CARD_NOT_FOUND" });
    }
    await admin.from("attendees").delete().eq("card_id", cardId);
    expect(await getCard(cardId)).toMatchObject({ ok: false, code: "CARD_NOT_FOUND" });
  });

  it("gives registered scanners 3-5 questions built from the card owner's profile, and nothing else", async () => {
    const aiko = await register({ intro: "CS student building a study app" });
    const ken = await register({ name: "Ken", email: "ken@x.io", organization: "Waseda", sectors: ["AI", "Climate"] });
    const aikoCard = await cardIdOf(aiko);

    const r = await getCardQuestions(ken, aikoCard);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.isMe).toBe(false);
    expect(r.data.questions.length).toBeGreaterThanOrEqual(3);
    expect(r.data.questions.length).toBeLessThanOrEqual(5);
    expect(new Set(r.data.questions).size).toBe(r.data.questions.length);
    // Same person, same questions: the pick is seeded by the card.
    expect(await getCardQuestions(ken, aikoCard)).toEqual(r);
    // Only question text goes out: no tokens, ids, email or raw profile fields.
    const { data } = await admin.from("attendees").select("id").eq("name", "Aiko").single();
    const payload = JSON.stringify(r);
    for (const secret of [aiko, ken, data!.id, aikoCard, "aiko@gmail.com", "device_token", "looking_for", "sectors"]) {
      expect(payload).not.toContain(secret);
    }

    expect(await getCardQuestions(aiko, aikoCard)).toMatchObject({ ok: true, data: { isMe: true } });
  });

  it("refuses card questions to unregistered phones and for unknown cards", async () => {
    const aiko = await register();
    const aikoCard = await cardIdOf(aiko);
    expect(await getCardQuestions(randomUUID(), aikoCard)).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
    expect(await getCardQuestions("", aikoCard)).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
    for (const bad of [randomUUID(), "not-a-uuid", aiko]) {
      expect(await getCardQuestions(aiko, bad)).toMatchObject({ ok: false, code: "CARD_NOT_FOUND" });
    }
  });
});
