import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import * as adminActions from "@/actions/admin";
import { getMatches, getMe, getMeetProfile, getMyGroup, registerAttendee, setShowInMatches } from "@/actions/attendee";
import { getMyGuesses, getQuizResults, submitGuess } from "@/actions/guess";
import { getInvestingResults, getMyInvestments, submitInvestments } from "@/actions/invest";
import { askQuestion } from "@/actions/qa";
import { ANSWERS } from "@/content/answers.server";
import { STARTUPS } from "@/content/startups";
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

const registration = {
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
  await resetDb();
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
    expect(await submitGuess(token as string, "aurora", 0)).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
  });

  it("returns UNKNOWN_ATTENDEE after the admin deletes the attendee", async () => {
    const token = await register();
    expect((await getMe(token)).ok).toBe(true);
    await admin.from("attendees").delete().eq("device_token", token);
    expect(await getMe(token)).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
  });

  it("recommends the internship with the most sector overlap", async () => {
    const token = await register({ sectors: ["Climate", "Hardware"] });
    const r = await getMe(token);
    expect(r.ok && r.data.internship?.id).toBe("midori-hw");
  });
});

describe("guessing", () => {
  it("is rejected while closed and accepted while open", async () => {
    const token = await register();
    expect(await submitGuess(token, "aurora", 1)).toMatchObject({ ok: false, code: "GUESSING_CLOSED" });
    await setState({ guessing_open: true });
    expect(await submitGuess(token, "aurora", 1)).toEqual({ ok: true, data: null });
    expect(await submitGuess(token, "aurora", 2)).toEqual({ ok: true, data: null });
    expect(await getMyGuesses(token)).toEqual({ ok: true, data: { aurora: 2 } });
    await setState({ guessing_open: false });
    expect(await submitGuess(token, "kumo", 0)).toMatchObject({ ok: false, code: "GUESSING_CLOSED" });
  });

  it("rejects unknown startups and option indexes", async () => {
    const token = await register();
    await setState({ guessing_open: true });
    expect(await submitGuess(token, "nope", 0)).toMatchObject({ code: "INVALID_INPUT" });
    expect(await submitGuess(token, "aurora", 3)).toMatchObject({ code: "INVALID_INPUT" });
  });

  it("results before the reveal contain no correct answers; after, they score correctly", async () => {
    const token = await register();
    await setState({ guessing_open: true });
    for (const s of STARTUPS) await submitGuess(token, s.id, ANSWERS[s.id]);
    await submitGuess(token, "aurora", (ANSWERS.aurora + 1) % 3); // one wrong

    const before = await getQuizResults(token);
    expect(before).toEqual({ ok: true, data: { revealed: false } });

    await setState({ guessing_open: false, quiz_revealed: true });
    const after = await getQuizResults(token);
    expect(after.ok && after.data.revealed && after.data.myScore).toBe(STARTUPS.length - 1);
    expect(after.ok && after.data.revealed && after.data.myRank).toBe(1);
  });
});

describe("investing", () => {
  const amounts = (a: Record<string, number>) => a;

  it("is rejected while closed", async () => {
    const token = await register();
    expect(await submitInvestments(token, amounts({ kumo: 1000 }))).toMatchObject({ ok: false, code: "INVESTING_CLOSED" });
  });

  it("rejects self-investing, over-budget and bad amounts", async () => {
    const founder = await register({ role: "founder", startupId: "aurora" });
    await setState({ investing_open: true });
    expect(await submitInvestments(founder, amounts({ aurora: 1000 }))).toMatchObject({ code: "SELF_INVEST" });
    expect(await submitInvestments(founder, amounts({ kumo: BUDGET, midori: 1 }))).toMatchObject({ code: "OVER_BUDGET" });
    expect(await submitInvestments(founder, amounts({ kumo: -1 }))).toMatchObject({ code: "INVALID_INPUT" });
    expect(await submitInvestments(founder, amounts({ kumo: 0.5 }))).toMatchObject({ code: "INVALID_INPUT" });
    expect(await submitInvestments(founder, amounts({ nope: 1 }))).toMatchObject({ code: "INVALID_INPUT" });
    // A zero for the own startup is fine (the form sends every field).
    expect(await submitInvestments(founder, amounts({ aurora: 0, kumo: BUDGET }))).toEqual({ ok: true, data: null });
    expect(await getMyInvestments(founder)).toEqual({ ok: true, data: { allocations: { kumo: BUDGET }, ownStartupId: "aurora" } });
  });

  it("two parallel submits from one attendee both succeed and one of them wins (R1)", async () => {
    const token = await register();
    await setState({ investing_open: true });
    const a = { kumo: 500_000, aurora: 500_000 };
    const b = { midori: 1_000_000 };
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
    await submitInvestments(t1, { kumo: 600_000, midori: 100_000 });
    await submitInvestments(t2, { kumo: 100_000 });
    expect(await getInvestingResults()).toEqual({ ok: true, data: { revealed: false } });

    await setState({ investing_open: false, investing_revealed: true });
    const r = await getInvestingResults();
    expect(r.ok && r.data.revealed && r.data.ranking.map((x) => [x.startupId, x.total, x.investorCount]).slice(0, 2)).toEqual([
      ["kumo", 700_000, 2],
      ["midori", 100_000, 1],
    ]);
    expect(r.ok && r.data.revealed && r.data.ranking).toHaveLength(STARTUPS.length);
  });
});

describe("Q&A", () => {
  it("only accepts questions while Q&A is open, tagged with the current pitch", async () => {
    const token = await register();
    expect(await askQuestion(token, "How do you make money?")).toMatchObject({ code: "QA_CLOSED" });
    await setState({ qa_open: true, current_pitch: "midori" });
    expect(await askQuestion(token, "  How do you make money?  ")).toEqual({ ok: true, data: null });
    expect(await askQuestion(token, "")).toMatchObject({ code: "INVALID_INPUT" });
    const { data } = await admin.from("questions").select("startup_id, body");
    expect(data).toEqual([{ startup_id: "midori", body: "How do you make money?" }]);
  });
});

describe("admin actions", () => {
  it("every admin action is rejected without the cookie", async () => {
    const calls = [
      adminActions.getAdminOverview(),
      adminActions.setPhase("investing_open", true),
      adminActions.setCurrentPitch("aurora"),
      adminActions.postAnnouncement("hi"),
      adminActions.deleteAttendee(randomUUID()),
      adminActions.setQuestionStarred(1, true),
      adminActions.formGroupsAction(),
      adminActions.resetEvent("RESET"),
    ];
    for (const r of await Promise.all(calls)) expect(r).toMatchObject({ ok: false, code: "UNAUTHORIZED" });
    const { data } = await admin.from("event_state").select("investing_open, current_pitch, announcement_seq").single();
    expect(data).toEqual({ investing_open: false, current_pitch: null, announcement_seq: 0 });
  });

  it("rejects a wrong password and a forged cookie", async () => {
    expect(await adminActions.adminLogin("wrong")).toMatchObject({ code: "UNAUTHORIZED" });
    jar.set("jva_admin", "forged-value");
    expect(await adminActions.setPhase("investing_open", true)).toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("works with a valid session: phases, pitch, announcements", async () => {
    await loginAdmin();
    expect(await adminActions.setPhase("guessing_open", true)).toEqual({ ok: true, data: null });
    expect(await adminActions.setCurrentPitch("kumo")).toEqual({ ok: true, data: null });
    expect(await adminActions.setCurrentPitch("nope")).toMatchObject({ code: "INVALID_INPUT" });
    expect(await adminActions.postAnnouncement("Break time")).toEqual({ ok: true, data: null });
    const { data } = await admin.from("event_state").select("guessing_open, current_pitch, announcement, announcement_seq").single();
    expect(data).toEqual({ guessing_open: true, current_pitch: "kumo", announcement: "Break time", announcement_seq: 1 });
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
    for (const t of tokens) await submitGuess(t, "kumo", 0);
    await adminActions.formGroupsAction();
    await setState({ guessing_open: false, quiz_revealed: true, groups_revealed: true });

    const payloads = JSON.stringify([
      await getMyGroup(tokens[0]),
      await getMatches(tokens[0]),
      await getQuizResults(tokens[0]),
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
    expect(r.ok && r.data.visible).toBe(true);
    expect(r.ok && r.data.matches.map((m) => m.name)).toEqual(["Cy", "Ben"]);
    expect(r.ok && r.data.matches[0]).toEqual({
      name: "Cy",
      role: "student",
      organization: "Keio",
      sectors: ["AI"],
      sharedSectors: ["AI"],
      lookingFor: ["internship"],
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

  it("lets you switch yourself on and off, and checks the token and input", async () => {
    const me = await register();
    const viewer = await register({ name: "Mei", email: "mei@x.io" });
    const names = async () => {
      const r = await getMatches(viewer);
      return r.ok ? r.data.matches.map((m) => m.name) : null;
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

describe("networking QR codes (/meet)", () => {
  async function meetCodeOf(token: string): Promise<string> {
    const r = await getMe(token);
    if (!r.ok) throw new Error(r.code);
    return r.data.meetCode;
  }

  it("gives every attendee their own random 12-character code", async () => {
    const codes = [await meetCodeOf(await register()), await meetCodeOf(await register({ name: "Ken" }))];
    for (const c of codes) expect(c).toMatch(/^[0-9a-f]{12}$/);
    expect(codes[0]).not.toBe(codes[1]);
  });

  it("shows the scanned person's public profile, what you share and questions for them", async () => {
    const me = await register({ name: "Aiko", sectors: ["AI", "Fintech"], lookingFor: ["cofounder"] });
    const ken = await register({
      name: "Ken Sato",
      role: "founder",
      startupId: STARTUPS[0].id,
      organization: "Waseda",
      sectors: ["AI", "Climate"],
      lookingFor: ["cofounder", "hire"],
      intro: "Building batteries",
      instagram: "ken.s",
      linkedin: "",
      email: "ken@x.io",
    });

    const r = await getMeetProfile(me, await meetCodeOf(ken));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data).toMatchObject({
      name: "Ken Sato",
      role: "founder",
      organization: "Waseda",
      startupName: STARTUPS[0].name,
      intro: "Building batteries",
      sectors: ["AI", "Climate"],
      lookingFor: ["cofounder", "hire"],
      instagram: "ken.s",
      linkedin: null,
      sharedSectors: ["AI"],
      sharedGoals: ["cofounder"],
      isMe: false,
    });
    expect(r.data.questions.length).toBeGreaterThanOrEqual(3);
    expect(r.data.questions.length).toBeLessThanOrEqual(5);
    expect(r.data.questions[0]).toContain(STARTUPS[0].name);
  });

  it("recognises your own code", async () => {
    const me = await register();
    const r = await getMeetProfile(me, await meetCodeOf(me));
    expect(r.ok && r.data).toMatchObject({ isMe: true, sharedSectors: [], sharedGoals: [] });
  });

  it("needs a registered scanner and a real code", async () => {
    const me = await register();
    const code = await meetCodeOf(me);
    expect(await getMeetProfile(randomUUID(), code)).toMatchObject({ ok: false, code: "UNKNOWN_ATTENDEE" });
    for (const bad of ["000000000000", "not-a-code", "", 42, null, `${code}'; drop table attendees;--`]) {
      expect(await getMeetProfile(me, bad)).toMatchObject({ ok: false, code: "UNKNOWN_PROFILE" });
    }
    // Codes are case-insensitive and ignore stray spaces (typed or copied).
    expect((await getMeetProfile(me, ` ${code.toUpperCase()} `)).ok).toBe(true);
  });

  it("never sends emails, ids or device tokens", async () => {
    const me = await register();
    const ken = await register({ name: "Ken", email: "ken.secret@x.io" });
    const payload = JSON.stringify(await getMeetProfile(me, await meetCodeOf(ken)));
    expect(payload).toContain("Ken");
    for (const secret of ["ken.secret@x.io", "aiko@gmail.com", me, ken, "device_token", "email", '"id"']) {
      expect(payload).not.toContain(secret);
    }
    const { data } = await admin.from("attendees").select("id");
    for (const { id } of data ?? []) expect(payload).not.toContain(id);
  });

  it("puts your own code on the group page once groups are revealed", async () => {
    await loginAdmin();
    const me = await register();
    await adminActions.formGroupsAction();
    await setState({ groups_revealed: true });
    const r = await getMyGroup(me);
    expect(r.ok && r.data.revealed && r.data.myMeetCode).toBe(await meetCodeOf(me));
  });
});
