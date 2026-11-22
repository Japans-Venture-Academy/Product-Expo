import { beforeEach, describe, expect, it } from "vitest";

import { BUDGET } from "@/lib/constants";
import { admin, anon, insertAttendee, resetDb, setState } from "@/test/db";

// Plan "Database security": proof that the browser (anon key) can read only
// event_state and investment_totals, and that replace_investments enforces its
// rules inside the database (R1/D13).

const TABLES = ["attendees", "guesses", "investments", "questions"] as const;
const ALL = ["aurora", "kumo", "midori", "sensei", "tsugi"];

beforeEach(resetDb);

describe("anon key", () => {
  it("can read the event_state row", async () => {
    const { data, error } = await anon.from("event_state").select("id, guessing_open").single();
    expect(error).toBeNull();
    expect(data).toEqual({ id: 1, guessing_open: false });
  });

  it("can read investment_totals", async () => {
    const { error } = await anon.from("investment_totals").select("*");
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
      guesses: { attendee_id: id, startup_id: "aurora", option_index: 0 },
      investments: { attendee_id: id, startup_id: "aurora", amount: 1 },
      questions: { attendee_id: id, startup_id: "aurora", body: "hi" },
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
    ];
    for (const { error } of await Promise.all(calls)) expect(error?.code).toBe("42501");
  });
});

describe("investment_totals", () => {
  it("only shows totals while investing is open or revealed", async () => {
    const { id } = await insertAttendee();
    await setState({ investing_open: true });
    await admin.rpc("replace_investments", {
      p_attendee: id,
      p_allocations: [{ startup_id: "kumo", amount: 1000 }],
      p_allowed: ALL,
      p_budget: BUDGET,
    });

    expect((await anon.from("investment_totals").select("*")).data).toEqual([{ startup_id: "kumo", total: 1000, investor_count: 1 }]);
    await setState({ investing_open: false });
    expect((await anon.from("investment_totals").select("*")).data).toEqual([]);
    await setState({ investing_revealed: true });
    expect((await anon.from("investment_totals").select("*")).data).toHaveLength(1);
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
    const { error } = await call(id, [{ startup_id: "kumo", amount: 1 }]);
    expect(error?.message).toBe("INVESTING_CLOSED");
  });

  it.each([
    ["over budget", [{ startup_id: "kumo", amount: BUDGET }, { startup_id: "aurora", amount: 1 }], "OVER_BUDGET"],
    ["a negative amount", [{ startup_id: "kumo", amount: -5 }], "NEGATIVE_AMOUNT"],
    ["a fractional amount", [{ startup_id: "kumo", amount: 1.5 }], "INVALID_ALLOCATIONS"],
    ["a string amount", [{ startup_id: "kumo", amount: "100" }], "INVALID_ALLOCATIONS"],
    ["a duplicate startup", [{ startup_id: "kumo", amount: 1 }, { startup_id: "kumo", amount: 2 }], "DUPLICATE_STARTUP"],
    ["an unknown startup", [{ startup_id: "nope", amount: 1 }], "STARTUP_NOT_ALLOWED"],
    ["a non-array", { kumo: 1 }, "INVALID_ALLOCATIONS"],
  ])("rejects %s", async (_label, allocations, code) => {
    const { id } = await insertAttendee();
    await setState({ investing_open: true });
    const { error } = await call(id, allocations);
    expect(error?.message).toBe(code);
    expect(await rows(id)).toEqual([]);
  });

  it("rejects a startup outside the allowed list (a founder's own)", async () => {
    const { id } = await insertAttendee({ role: "founder", startup_id: "aurora" });
    await setState({ investing_open: true });
    const { error } = await call(id, [{ startup_id: "aurora", amount: 1 }], ALL.filter((s) => s !== "aurora"));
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
    await call(id, [{ startup_id: "kumo", amount: 300 }, { startup_id: "aurora", amount: 200 }]);
    await call(id, [{ startup_id: "midori", amount: 700 }, { startup_id: "kumo", amount: 0 }]);
    expect(await rows(id)).toEqual([{ startup_id: "midori", amount: 700 }]);
  });

  it("serializes parallel submits for one attendee: no error, one submission wins, total within budget", async () => {
    const { id } = await insertAttendee();
    await setState({ investing_open: true });
    const a = [{ startup_id: "kumo", amount: 600_000 }, { startup_id: "aurora", amount: 400_000 }];
    const b = [{ startup_id: "midori", amount: 900_000 }];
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
    await resetDb();
    const after = (await admin.from("event_state").select("event_epoch, announcement_seq, announcement").single()).data!;
    expect(after.announcement_seq).toBe(0);
    expect(after.announcement).toBeNull();
    expect(after.event_epoch).not.toBe(before.event_epoch);
  });
});
