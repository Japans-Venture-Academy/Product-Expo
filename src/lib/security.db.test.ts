import { beforeEach, describe, expect, it } from "vitest";

import { BUDGET } from "@/lib/constants";
import { admin, anon, insertAttendee, resetDb, setState } from "@/test/db";

// Plan "Database security": proof that the browser (anon key) can read only
// event_state and investment_totals, and that replace_investments enforces its
// rules inside the database (R1/D13).

const TABLES = ["attendees", "guesses", "investments", "questions", "recall_answers", "recall_key", "investment_reasons"] as const;
const ALL = ["aeruba", "commumate", "folio", "weare"];

beforeEach(resetDb);

describe("anon key", () => {
  it("can read the event_state row", async () => {
    const { data, error } = await anon.from("event_state").select("id, guessing_open").single();
    expect(error).toBeNull();
    expect(data).toEqual({ id: 1, guessing_open: false });
  });

  it.each(["investment_totals", "investing_progress", "recall_question_stats", "attendee_counts"] as const)("can read the %s view", async (view) => {
    const { error } = await anon.from(view).select("*");
    expect(error).toBeNull();
  });

  it("cannot change event_state", async () => {
    const { error } = await anon.from("event_state").update({ investing_open: true }).eq("id", 1);
    expect(error?.code).toBe("42501");
  });

  it.each(TABLES)("cannot read %s", async (table) => {
    const { data, error } = await anon.from(table).select("*");
    expect(error?.code).toBe("42501"); // permission denied, not just zero rows
    expect(data).toBeNull();
  });

  it.each(TABLES)("cannot write %s", async (table) => {
    const { id } = await insertAttendee();
    const rows = {
      attendees: { name: "Hacker", role: "student" },
      guesses: { attendee_id: id, startup_id: "aeruba", option_index: 0 },
      investments: { attendee_id: id, startup_id: "aeruba", amount: 1 },
      questions: { attendee_id: id, startup_id: "aeruba", body: "hi" },
      recall_answers: { attendee_id: id, question_id: "aeruba-q1", option_index: 0 },
      recall_key: { question_id: "aeruba-q1", startup_id: "aeruba", correct_index: 0 },
      investment_reasons: { attendee_id: id, startup_id: "aeruba", reason: "team" },
    } as const;
    const { error } = await anon.from(table).insert(rows[table] as never);
    expect(error?.code).toBe("42501");
  });

  it("cannot call any of the functions", async () => {
    const { id } = await insertAttendee();
    const calls = [
      anon.rpc("replace_investments", { p_attendee: id, p_allocations: [], p_allowed: ALL, p_budget: BUDGET }),
      anon.rpc("announce", { p_text: "pwned" }),
      anon.rpc("assign_groups", { p_assignments: [] }),
      anon.rpc("reset_event"),
      anon.rpc("open_recall_round", { p_startup: "aeruba" }),
      anon.rpc("close_recall_round", { p_startup: "aeruba", p_key: [] }),
    ];
    for (const { error } of await Promise.all(calls)) expect(error?.code).toBe("42501");
  });
});

describe("investment_totals and investing_progress (F4)", () => {
  async function invest(allocations: { startup_id: string; amount: number }[]) {
    const { id } = await insertAttendee();
    const { error } = await admin.rpc("replace_investments", { p_attendee: id, p_allocations: allocations, p_allowed: ALL, p_budget: BUDGET });
    expect(error).toBeNull();
  }

  it("per-startup totals stay hidden while investing is open, and appear only after the reveal", async () => {
    expect((await anon.from("investing_progress").select("*").single()).data).toEqual({ investor_count: 0, total_deployed: 0 });
    await setState({ investing_open: true });
    await invest([{ startup_id: "commumate", amount: 1000 }]);
    await invest([{ startup_id: "commumate", amount: 500 }, { startup_id: "aeruba", amount: 200 }]);

    expect((await anon.from("investment_totals").select("*")).data).toEqual([]);
    // Only how many people invested and the total: no startup, no person.
    expect((await anon.from("investing_progress").select("*").single()).data).toEqual({ investor_count: 2, total_deployed: 1700 });

    await setState({ investing_open: false });
    expect((await anon.from("investment_totals").select("*")).data).toEqual([]);
    await setState({ investing_revealed: true });
    expect((await anon.from("investment_totals").select("*").order("startup_id")).data).toEqual([
      { startup_id: "aeruba", total: 200, investor_count: 1 },
      { startup_id: "commumate", total: 1500, investor_count: 2 },
    ]);
  });
});

describe("attendee_counts (F5)", () => {
  it("is one row of counts by role, no names or ids", async () => {
    await insertAttendee({ role: "student" });
    await insertAttendee({ role: "student" });
    await insertAttendee({ role: "investor" });
    const { data, error } = await anon.from("attendee_counts").select("*").single();
    expect(error).toBeNull();
    expect(data).toEqual({ students: 2, founders: 0, investors: 1, total: 3 });
  });
});

describe("recall_question_stats (F3)", () => {
  it("is anon-readable, and shows only closed rounds: correct option and % right, no per-person data", async () => {
    const people = await Promise.all([insertAttendee(), insertAttendee(), insertAttendee()]);
    expect((await admin.rpc("open_recall_round", { p_startup: "aeruba" })).error).toBeNull();
    // Two of three pick option 1 for q1; one answers q2.
    const answers = [
      { attendee_id: people[0].id, question_id: "aeruba-q1", option_index: 1 },
      { attendee_id: people[1].id, question_id: "aeruba-q1", option_index: 1 },
      { attendee_id: people[2].id, question_id: "aeruba-q1", option_index: 0 },
      { attendee_id: people[0].id, question_id: "aeruba-q2", option_index: 2 },
    ];
    expect((await admin.from("recall_answers").insert(answers)).error).toBeNull();

    // Open round: nothing public, and no key in the database yet.
    expect((await anon.from("recall_question_stats").select("*")).data).toEqual([]);
    expect((await admin.from("recall_key").select("*")).data).toEqual([]);

    const key = [
      { question_id: "aeruba-q1", correct_index: 1 },
      { question_id: "aeruba-q2", correct_index: 0 },
      { question_id: "aeruba-q3", correct_index: 2 },
    ];
    expect((await admin.rpc("close_recall_round", { p_startup: "aeruba", p_key: key })).error).toBeNull();
    const { data, error } = await anon.from("recall_question_stats").select("*").order("question_id");
    expect(error).toBeNull();
    expect(data).toEqual([
      { startup_id: "aeruba", question_id: "aeruba-q1", correct_index: 1, answer_count: 3, correct_count: 2, percent_correct: 67 },
      { startup_id: "aeruba", question_id: "aeruba-q2", correct_index: 0, answer_count: 1, correct_count: 0, percent_correct: 0 },
      { startup_id: "aeruba", question_id: "aeruba-q3", correct_index: 2, answer_count: 0, correct_count: 0, percent_correct: 0 },
    ]);
  });

  it("close_recall_round refuses a round that isn't the open one", async () => {
    expect((await admin.rpc("close_recall_round", { p_startup: "aeruba", p_key: [] })).error?.message).toBe("NO_RECALL_ROUND");
  });
});

describe("replace_investments", () => {
  const call = (attendee: string, allocations: unknown, allowed = ALL) =>
    admin.rpc("replace_investments", { p_attendee: attendee, p_allocations: allocations as never, p_allowed: allowed, p_budget: BUDGET });

  async function rows(attendee: string) {
    const { data } = await admin.from("investments").select("startup_id, amount").eq("attendee_id", attendee).order("startup_id");
    return data!;
  }

  it("is rejected while investing is closed (re-checked inside the function)", async () => {
    const { id } = await insertAttendee();
    const { error } = await call(id, [{ startup_id: "commumate", amount: 1 }]);
    expect(error?.message).toBe("INVESTING_CLOSED");
  });

  it.each([
    ["over budget", [{ startup_id: "commumate", amount: BUDGET }, { startup_id: "aeruba", amount: 1 }], "OVER_BUDGET"],
    ["a negative amount", [{ startup_id: "commumate", amount: -5 }], "NEGATIVE_AMOUNT"],
    ["a fractional amount", [{ startup_id: "commumate", amount: 1.5 }], "INVALID_ALLOCATIONS"],
    ["a string amount", [{ startup_id: "commumate", amount: "100" }], "INVALID_ALLOCATIONS"],
    ["a duplicate startup", [{ startup_id: "commumate", amount: 1 }, { startup_id: "commumate", amount: 2 }], "DUPLICATE_STARTUP"],
    ["an unknown startup", [{ startup_id: "nope", amount: 1 }], "STARTUP_NOT_ALLOWED"],
    ["a non-array", { commumate: 1 }, "INVALID_ALLOCATIONS"],
  ])("rejects %s", async (_label, allocations, code) => {
    const { id } = await insertAttendee();
    await setState({ investing_open: true });
    const { error } = await call(id, allocations);
    expect(error?.message).toBe(code);
    expect(await rows(id)).toEqual([]);
  });

  it("rejects a startup outside the allowed list (a founder's own)", async () => {
    const { id } = await insertAttendee({ role: "founder", startup_id: "aeruba" });
    await setState({ investing_open: true });
    const { error } = await call(id, [{ startup_id: "aeruba", amount: 1 }], ALL.filter((s) => s !== "aeruba"));
    expect(error?.message).toBe("STARTUP_NOT_ALLOWED");
  });

  it("rejects an unknown attendee", async () => {
    await setState({ investing_open: true });
    const { error } = await call("00000000-0000-0000-0000-000000000000", []);
    expect(error?.message).toBe("UNKNOWN_ATTENDEE");
  });

  it("replaces previous allocations and drops zero amounts", async () => {
    const { id } = await insertAttendee();
    await setState({ investing_open: true });
    await call(id, [{ startup_id: "commumate", amount: 300 }, { startup_id: "aeruba", amount: 200 }]);
    await call(id, [{ startup_id: "folio", amount: 700 }, { startup_id: "commumate", amount: 0 }]);
    expect(await rows(id)).toEqual([{ startup_id: "folio", amount: 700 }]);
  });

  it("serializes parallel submits for one attendee: no error, one submission wins, total within budget", async () => {
    const { id } = await insertAttendee();
    await setState({ investing_open: true });
    const a = [{ startup_id: "commumate", amount: 600_000 }, { startup_id: "aeruba", amount: 400_000 }];
    const b = [{ startup_id: "folio", amount: 900_000 }];
    const results = await Promise.all([call(id, a), call(id, b), call(id, a), call(id, b)]);
    for (const r of results) expect(r.error).toBeNull();

    const final = await rows(id);
    const total = final.reduce((sum, r) => sum + r.amount, 0);
    expect(total).toBeLessThanOrEqual(BUDGET);
    const asA = [...a].sort((x, y) => x.startup_id.localeCompare(y.startup_id));
    expect([JSON.stringify(asA), JSON.stringify(b)]).toContain(JSON.stringify(final));
  });
});

describe("announce / reset_event", () => {
  it("increments the seq in SQL, and reset starts a new epoch", async () => {
    const before = (await admin.from("event_state").select("event_epoch").single()).data!;
    expect((await admin.rpc("announce", { p_text: "one" })).data).toBe(1);
    expect((await admin.rpc("announce", { p_text: "two" })).data).toBe(2);
    await setState({ registration_open: true });
    await admin.rpc("open_recall_round", { p_startup: "commumate" });
    await admin.rpc("close_recall_round", { p_startup: "commumate", p_key: [{ question_id: "commumate-q1", correct_index: 1 }] });
    await admin.rpc("open_recall_round", { p_startup: "aeruba" });
    await setState({ timeline_now: 3 });
    await resetDb();
    const after = (
      await admin
        .from("event_state")
        .select("event_epoch, announcement_seq, announcement, registration_open, recall_round, recall_closed, timeline_now")
        .single()
    ).data!;
    expect(after.timeline_now).toBeNull();
    expect(after.registration_open).toBe(false);
    expect(after.recall_round).toBeNull();
    expect(after.recall_closed).toEqual([]);
    expect((await admin.from("recall_key").select("*")).data).toEqual([]);
    expect(after.announcement_seq).toBe(0);
    expect(after.announcement).toBeNull();
    expect(after.event_epoch).not.toBe(before.event_epoch);
  });
});
