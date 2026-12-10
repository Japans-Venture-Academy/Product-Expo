// Seed + load script (plan "Verification"): 200 simulated phones polling and
// investing at the same time, against the LOCAL Supabase stack only.
//
//   npm run load-test            # seeds, runs, then performs the guarded reset
//   npm run load-test -- --keep  # leaves the seeded data for inspection
//
// What it simulates:
// - 200 phones polling event_state every 3s and investing_progress (the
//   "87 people have invested" count, F4) every 5s with the public anon key,
//   exactly like the browser does.
// - The admin opening and closing investing; each phone records how long it
//   took to see the change (success criterion: every phone within 5s).
// - Every attendee submitting investments from "two tabs" at once through
//   replace_investments (what the server action calls), plus one over-budget
//   attempt each. Success: no unexpected errors, no total over budget.
// It does not load the Next.js server itself; writes go straight to the
// database function the server action uses.

import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(URL_)) {
  throw new Error(`load-test only runs against the local Supabase, got ${URL_}`);
}

const CLIENTS = 200;
const BUDGET = 1_000_000;
const STARTUPS = ["aeruba", "commumate", "folio", "weare"];
const STATE_POLL_MS = 3_000;
const PROGRESS_POLL_MS = 5_000;
const KEEP = process.argv.includes("--keep");

const service = createClient(URL_, SERVICE, { auth: { persistSession: false } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Stats = { requests: number; errors: number; latencies: number[] };
const pollStats: Stats = { requests: 0, errors: 0, latencies: [] };

// One simulated phone: plain REST calls with the anon key, like supabase-js does.
async function anonGet(path: string): Promise<unknown> {
  const started = performance.now();
  pollStats.requests++;
  try {
    const res = await fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` } });
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } catch {
    pollStats.errors++;
    return null;
  } finally {
    pollStats.latencies.push(performance.now() - started);
  }
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;
}

async function main() {
  console.log(`Seeding ${CLIENTS} attendees on ${URL_} …`);
  await service.rpc("reset_event").throwOnError();
  const rows = Array.from({ length: CLIENTS }, (_, i) => ({
    name: `Load ${i}`,
    role: i % 10 === 0 ? "founder" : "student",
    startup_id: i % 10 === 0 ? STARTUPS[i % STARTUPS.length] : null,
    sectors: ["AI"],
  }));
  const { data: attendees } = await service.from("attendees").insert(rows).select("id, startup_id").throwOnError();

  // Phones: each polls state every 3s (staggered start) and records the first
  // time it sees the new investing_open value after each admin flip.
  let running = true;
  let flipAt = 0;
  let flipGeneration = 0;
  let target: boolean | null = null;
  const seenAfter: number[] = [];
  const phones = Array.from({ length: CLIENTS }, async (_, i) => {
    await sleep((i / CLIENTS) * STATE_POLL_MS);
    let lastProgress = 0;
    let seenGeneration = 0;
    while (running) {
      const state = (await anonGet("event_state?select=investing_open&id=eq.1")) as { investing_open: boolean }[] | null;
      if (target !== null && seenGeneration !== flipGeneration && state?.[0]?.investing_open === target) {
        seenAfter.push(Date.now() - flipAt);
        seenGeneration = flipGeneration;
      }
      if (Date.now() - lastProgress >= PROGRESS_POLL_MS) {
        lastProgress = Date.now();
        await anonGet("investing_progress?select=investor_count");
      }
      await sleep(STATE_POLL_MS);
    }
  });

  async function flip(open: boolean, label: string) {
    seenAfter.length = 0;
    flipAt = Date.now();
    target = open;
    flipGeneration++;
    await service.from("event_state").update({ investing_open: open }).eq("id", 1).throwOnError();
    const deadline = Date.now() + 10_000;
    while (seenAfter.length < CLIENTS && Date.now() < deadline) await sleep(100);
    const max = Math.max(...seenAfter);
    console.log(
      `${label}: ${seenAfter.length}/${CLIENTS} phones saw it · p50 ${percentile(seenAfter, 50)}ms · p95 ${percentile(seenAfter, 95)}ms · max ${max}ms`,
    );
    return seenAfter.length === CLIENTS && max <= 5_000;
  }

  await sleep(STATE_POLL_MS * 2); // warm up: every phone has polled
  const openedOk = await flip(true, "Open investing ");

  // Everyone submits from two tabs at once, plus one over-budget attempt.
  // At most BURST attendees submit at the same instant (3 calls each in
  // flight together, so the per-attendee lock race is still exercised). An
  // unlimited burst of 600 sockets from one process trips the local Kong
  // gateway's 512 worker_connections cap, which no real traffic looks like.
  const BURST = 40;
  console.log(`Submitting ${CLIENTS * 3} investment calls (${BURST} attendees × 3 calls in flight at a time) …`);
  let unexpected = 0;
  let overBudgetRejected = 0;
  const started = performance.now();
  const queue = [...attendees!];
  const submitAll = (a: { id: string; startup_id: string | null }) => {
      const allowed = STARTUPS.filter((s) => s !== a.startup_id);
      const pick = () => {
        const [x, y] = [...allowed].sort(() => Math.random() - 0.5);
        const amount = Math.floor(Math.random() * 50) * 10_000;
        return [
          { startup_id: x, amount },
          { startup_id: y, amount: BUDGET - amount },
        ];
      };
      const call = (allocations: unknown) =>
        service.rpc("replace_investments", { p_attendee: a.id, p_allocations: allocations, p_allowed: allowed, p_budget: BUDGET });
      return Promise.all([
        call(pick()).then((r) => r.error && unexpected++),
        call(pick()).then((r) => r.error && unexpected++),
        call([{ startup_id: allowed[0], amount: BUDGET + 1 }]).then((r) =>
          r.error?.message === "OVER_BUDGET" ? overBudgetRejected++ : unexpected++,
        ),
      ]);
  };
  await Promise.all(
    Array.from({ length: BURST }, async () => {
      for (let a = queue.shift(); a; a = queue.shift()) await submitAll(a);
    }),
  );
  console.log(`  done in ${Math.round(performance.now() - started)}ms · unexpected errors ${unexpected} · over-budget rejected ${overBudgetRejected}/${CLIENTS}`);

  const investments = (await service.from("investments").select("attendee_id, amount").range(0, 9999).throwOnError()).data!;
  const totals = new Map<string, number>();
  for (const i of investments) totals.set(i.attendee_id, (totals.get(i.attendee_id) ?? 0) + i.amount);
  const overBudget = [...totals.values()].filter((t) => t > BUDGET).length;
  console.log(`  ${totals.size} attendees invested · attendees over budget: ${overBudget}`);

  await sleep(PROGRESS_POLL_MS + 1_000); // let a progress-poll round run with data
  const closedOk = await flip(false, "Close investing");
  running = false;
  await Promise.all(phones);

  console.log(
    `Polling: ${pollStats.requests} requests · ${pollStats.errors} errors · p50 ${Math.round(percentile(pollStats.latencies, 50))}ms · p95 ${Math.round(percentile(pollStats.latencies, 95))}ms`,
  );

  if (!KEEP) {
    await service.rpc("reset_event").throwOnError();
    console.log("Guarded reset done (pass --keep to inspect the data instead).");
  }

  const pass = openedOk && closedOk && unexpected === 0 && overBudget === 0 && overBudgetRejected === CLIENTS && pollStats.errors === 0;
  console.log(pass ? "RESULT: PASS" : "RESULT: FAIL");
  process.exit(pass ? 0 : 1);
}

await main();
