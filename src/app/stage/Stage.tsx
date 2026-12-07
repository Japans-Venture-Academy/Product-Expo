"use client";

import Image from "next/image";
import QRCode from "qrcode";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { STARTUPS } from "@/content/startups";
import { formatYen, STATE_POLL_MS } from "@/lib/constants";
import { clock, revealOrder, stageMode, type StageMode } from "@/lib/stage";
import type { StartupTotal } from "@/lib/scoring";
import { browserClient } from "@/lib/supabase/browser";
import { useEventState, useVisiblePolling } from "@/lib/useEventState";

// The projector page (F5). Read-only: it never calls an action. It uses the
// event_state poll from the root layout and reads the public aggregate views
// every 3 s. Only the event code comes from the server (admin-gated).

const RECALL_SECONDS = 60;
const INVEST_SECONDS = 10 * 60;

type Stats = { startupId: string; questionId: string; correctIndex: number; percentCorrect: number; answerCount: number };

type StageData = {
  counts: { students: number; founders: number; investors: number; total: number } | null;
  progress: { investorCount: number; totalDeployed: number } | null;
  totals: StartupTotal[];
  stats: Stats[];
};

function useStageData(): StageData {
  const [data, setData] = useState<StageData>({ counts: null, progress: null, totals: [], stats: [] });
  const load = useCallback(async () => {
    const db = browserClient();
    const [counts, progress, totals, stats] = await Promise.all([
      db.from("attendee_counts").select("*").single(),
      db.from("investing_progress").select("*").single(),
      db.from("investment_totals").select("*"),
      db.from("recall_question_stats").select("*"),
    ]);
    // Keep the last good value of anything that failed; the next poll retries.
    setData((prev) => ({
      counts: counts.data
        ? {
            students: counts.data.students ?? 0,
            founders: counts.data.founders ?? 0,
            investors: counts.data.investors ?? 0,
            total: counts.data.total ?? 0,
          }
        : prev.counts,
      progress: progress.data
        ? { investorCount: progress.data.investor_count ?? 0, totalDeployed: progress.data.total_deployed ?? 0 }
        : prev.progress,
      totals: totals.data
        ? totals.data.map((t) => ({ startupId: t.startup_id!, total: t.total ?? 0, investorCount: t.investor_count ?? 0 }))
        : prev.totals,
      stats: stats.data
        ? stats.data.map((s) => ({
            startupId: s.startup_id!,
            questionId: s.question_id!,
            correctIndex: s.correct_index ?? 0,
            percentCorrect: s.percent_correct ?? 0,
            answerCount: s.answer_count ?? 0,
          }))
        : prev.stats,
    }));
  }, []);
  useVisiblePolling(load, STATE_POLL_MS);
  return data;
}

// A clock that ticks 4 times a second (0 until the first tick).
function useNow(): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  return now;
}

// When this screen first saw `key` (e.g. the open recall round), for a local
// countdown. null while key is null.
function useStartedAt(key: string | null): number | null {
  const [entry, setEntry] = useState<{ key: string; at: number } | null>(null);
  useEffect(() => {
    if (!key) return;
    const timer = setTimeout(() => setEntry((e) => (e?.key === key ? e : { key, at: Date.now() })), 0);
    return () => clearTimeout(timer);
  }, [key]);
  return key && entry?.key === key ? entry.at : null;
}

const startupById = (id: string) => STARTUPS.find((s) => s.id === id);

// "1 investor", "87 investors".
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function Big({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`font-black leading-[0.95] tracking-[-0.045em] ${className}`}>{children}</p>;
}

function Label({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <p className="text-[2.2vh] font-bold uppercase tracking-[0.4em] text-brand-text" style={color ? { color } : undefined}>
      {children}
    </p>
  );
}

function Join({ eventCode, counts, hidden }: { eventCode: string | null; counts: StageData["counts"]; hidden: boolean }) {
  const [qr, setQr] = useState<{ url: string; image: string } | null>(null);
  const [origin, setOrigin] = useState("");
  const url = eventCode && origin ? `${origin}/register?code=${encodeURIComponent(eventCode)}` : null;

  useEffect(() => {
    const timer = setTimeout(() => setOrigin(window.location.origin), 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    QRCode.toDataURL(url, { width: 900, margin: 1, errorCorrectionLevel: "M" }).then((image) => {
      if (!cancelled) setQr({ url, image });
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!eventCode) {
    return <Big className="text-[6vh] text-warn">EVENT_CODE is not set on the server: nobody can register.</Big>;
  }
  return (
    <div className="flex w-full items-center justify-center gap-[6vw]">
      <div className="grid size-[56vh] shrink-0 place-items-center rounded-[3vh] bg-white p-[2vh] shadow-[0_0_80px_rgb(255_255_255/0.25)]">
        {qr?.url === url && (
          // eslint-disable-next-line @next/next/no-img-element -- a generated data URL, nothing to optimize
          <img src={qr.image} alt={`QR code to ${url}`} className="size-full [image-rendering:pixelated]" />
        )}
      </div>
      <div className="min-w-0">
        <Label>Join the Fund</Label>
        <Big className="mt-[2vh] text-[9vh]">Scan to play investor.</Big>
        <p className="mt-[2vh] text-[3vh] text-muted">or open {origin.replace(/^https?:\/\//, "")}/register</p>
        <p className="mt-[5vh] text-[2.2vh] font-bold uppercase tracking-[0.4em] text-faint">Event code</p>
        <p className="font-mono text-[12vh] font-black tracking-[0.08em]" data-testid="stage-code">
          {eventCode}
        </p>
        <p className="mt-[3vh] text-[3.4vh] font-medium tabular-nums" data-testid="stage-counts">
          {counts && !hidden
            ? `${plural(counts.students, "student")} · ${plural(counts.founders, "founder")} · ${plural(counts.investors, "investor")} have joined`
            : "\u00a0"}
        </p>
      </div>
    </div>
  );
}

function Pitch({ startupId, qaOpen }: { startupId: string; qaOpen: boolean }) {
  const s = startupById(startupId);
  if (!s) return null;
  return (
    <div className="text-center">
      <Label color={s.color}>Now pitching · {s.tag}</Label>
      <Big className="mt-[3vh] text-[18vh] [text-shadow:0_0_80px_currentColor]">
        <span style={{ color: s.color }}>{s.name}</span>
      </Big>
      {qaOpen && <p className="mt-[6vh] text-[4vh] font-bold">Q&amp;A is open: ask the founder on your phone</p>}
    </div>
  );
}

function RecallOpen({ startupId, startedAt, now }: { startupId: string; startedAt: number | null; now: number }) {
  const s = startupById(startupId);
  if (!s) return null;
  const left = startedAt && now ? RECALL_SECONDS - (now - startedAt) / 1000 : RECALL_SECONDS;
  return (
    <div className="text-center">
      <Label color={s.color}>Recall round · earn extra capital</Label>
      <Big className="mt-[3vh] text-[11vh]">
        Round: <span style={{ color: s.color }}>{s.name}</span>
      </Big>
      <p className="mt-[2vh] text-[4.5vh] font-bold">Answer on your phone</p>
      <Big className="mt-[5vh] text-[22vh] tabular-nums">{left > 0 ? clock(left) : "Time's up!"}</Big>
    </div>
  );
}

function RecallResults({ startupId, stats }: { startupId: string; stats: Stats[] }) {
  const s = startupById(startupId);
  if (!s) return null;
  return (
    <div className="w-full">
      <div className="text-center">
        <Label color={s.color}>Recall round · the answers</Label>
        <Big className="mt-[2vh] text-[8vh]">
          Round: <span style={{ color: s.color }}>{s.name}</span>
        </Big>
      </div>
      <div className="mt-[5vh] grid grid-cols-3 gap-[2vw]">
        {s.recall.map((q) => {
          const stat = stats.find((x) => x.questionId === q.id);
          return (
            <div key={q.id} className="gborder p-[3vh]" data-live="">
              <p className="text-[3vh] font-bold leading-tight">{q.question}</p>
              <ul className="mt-[2.5vh] space-y-[1.2vh]">
                {q.options.map((option, index) => {
                  const correct = stat?.correctIndex === index;
                  return (
                    <li
                      key={index}
                      className={`rounded-[1.5vh] px-[1.5vh] py-[1.2vh] text-[2.6vh] ${correct ? "font-black text-ink" : "border border-line-2 text-muted"}`}
                      style={correct ? { backgroundColor: s.color } : undefined}
                    >
                      {correct && <span aria-hidden="true">✓ </span>}
                      {option}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-[2.5vh] text-[3.4vh] font-black tabular-nums" data-testid={`stage-percent-${q.id}`}>
                {stat ? `${stat.percentCorrect}% got it right` : "…"}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Investing({ progress, timer, now, hidden }: { progress: StageData["progress"]; timer: number | null; now: number; hidden: boolean }) {
  const left = timer && now ? INVEST_SECONDS - (now - timer) / 1000 : INVEST_SECONDS;
  return (
    <div className="text-center">
      <Label>Term Sheet is open · invest your fund</Label>
      <Big className="mt-[3vh] text-[30vh] tabular-nums">{left > 0 ? clock(left) : "Time's up!"}</Big>
      <p className="mt-[3vh] text-[5vh] font-bold tabular-nums" data-testid="stage-progress">
        {progress && !hidden ? `${plural(progress.investorCount, "investor")} · ${formatYen(progress.totalDeployed)} deployed` : "\u00a0"}
      </p>
    </div>
  );
}

function InvestingClosed({ progress, hidden }: { progress: StageData["progress"]; hidden: boolean }) {
  return (
    <div className="text-center">
      <Label>Term sheets are in</Label>
      <Big className="mt-[3vh] text-[12vh]">The Audience Award is revealed at 20:50.</Big>
      <p className="mt-[5vh] text-[5vh] font-bold tabular-nums">
        {progress && !hidden ? `${plural(progress.investorCount, "investor")} · ${formatYen(progress.totalDeployed)} deployed` : "\u00a0"}
      </p>
    </div>
  );
}

// MC-driven: step 0 = total deployed, then one startup per step from the
// lowest to the highest. The last one is the Audience Award.
function Reveal({ data, step, hidden }: { data: StageData; step: number; hidden: boolean }) {
  const order = revealOrder(
    STARTUPS.map((s) => s.id),
    data.totals,
  );
  const shown = Math.min(step, order.length);
  if (shown === 0) {
    return (
      <div className="text-center">
        <Label>The results</Label>
        <Big className="mt-[3vh] text-[16vh] tabular-nums" data-testid="stage-deployed">
          {data.progress && !hidden ? formatYen(data.progress.totalDeployed) : "¥ • • •"}
        </Big>
        <p className="mt-[2vh] text-[5vh] font-bold tabular-nums">
          deployed by {data.progress && !hidden ? plural(data.progress.investorCount, "investor") : "••• investors"}
        </p>
      </div>
    );
  }
  const max = Math.max(1, ...order.map((r) => r.total));
  // Rank 1 at the top; rows fill from the bottom (lowest) up.
  const byRank = [...order].reverse();
  return (
    <div className="w-full max-w-[150vh]">
      <ol className="space-y-[2.2vh]">
        {byRank.map((row, i) => {
          const revealedIndex = order.length - 1 - i; // position in the reveal order
          const visible = revealedIndex < shown;
          const s = startupById(row.startupId)!;
          const winner = visible && revealedIndex === order.length - 1;
          return (
            <li
              key={row.startupId}
              className={`flex items-center gap-[3vh] rounded-[2.5vh] px-[3vh] py-[2.2vh] transition-all duration-700 ${winner ? "bg-gold/15 shadow-[0_0_80px_rgb(243_211_107/0.35)]" : "bg-white/4"}`}
            >
              <span className="w-[8vh] font-mono text-[5vh] font-black text-faint">{i + 1}</span>
              {visible ? (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="text-[6vh] font-black leading-none tracking-[-0.03em]" style={{ color: s.color }} data-testid={winner ? "stage-audience-award" : undefined}>
                      {s.name}
                    </p>
                    <div className="mt-[1.5vh] h-[1vh] rounded-full bg-white/8">
                      <div className="h-full rounded-full" style={{ width: hidden ? "0%" : `${(row.total / max) * 100}%`, backgroundColor: s.color }} />
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    {winner && <p className="text-[2.2vh] font-bold uppercase tracking-[0.35em] text-gold">Audience Award</p>}
                    <p className="text-[5vh] font-black">{hidden ? "¥ • • •" : formatYen(row.total)}</p>
                    <p className="text-[2.6vh] text-muted">{hidden ? "\u00a0" : plural(row.investorCount, "investor")}</p>
                  </div>
                </>
              ) : (
                <p className="flex-1 text-[6vh] font-black text-faint">?</p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const MODE_LABEL: Record<StageMode["kind"], string> = {
  join: "Join",
  pitch: "Now pitching",
  "recall-open": "Recall round",
  "recall-results": "Recall results",
  investing: "Investing",
  "investing-closed": "Investing closed",
  reveal: "Reveal",
};

export function Stage({ eventCode }: { eventCode: string | null }) {
  const { state, error } = useEventState();
  const data = useStageData();
  const now = useNow();
  const [hidden, setHidden] = useState(false);
  const [timer, setTimer] = useState<number | null>(null);
  // The reveal step belongs to one event epoch, so a reset starts it over.
  const [reveal, setReveal] = useState<{ epoch: string; step: number }>({ epoch: "", step: 0 });

  const mode: StageMode = state ? stageMode(state, data.progress?.investorCount ?? 0) : { kind: "join" };
  const epoch = state?.event_epoch ?? "";
  const step = reveal.epoch === epoch ? reveal.step : 0;
  const recallStartedAt = useStartedAt(mode.kind === "recall-open" ? `${epoch}:${mode.startupId}` : null);

  // H = hide numbers, Space/→ = next reveal step (← back), T = timer, F = fullscreen.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "h") setHidden((h) => !h);
      else if (key === "t") setTimer((t) => (t === null ? Date.now() : null));
      else if (key === "f") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.();
      } else if (key === " " || key === "arrowright") {
        event.preventDefault();
        setReveal((r) => ({ epoch, step: (r.epoch === epoch ? r.step : 0) + 1 }));
      } else if (key === "arrowleft" || key === "backspace") {
        setReveal((r) => ({ epoch, step: Math.max(0, (r.epoch === epoch ? r.step : 0) - 1) }));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [epoch]);

  let content: ReactNode;
  switch (mode.kind) {
    case "join":
      content = <Join eventCode={eventCode} counts={data.counts} hidden={hidden} />;
      break;
    case "pitch":
      content = <Pitch startupId={mode.startupId} qaOpen={!!state?.qa_open} />;
      break;
    case "recall-open":
      content = <RecallOpen startupId={mode.startupId} startedAt={recallStartedAt} now={now} />;
      break;
    case "recall-results":
      content = <RecallResults startupId={mode.startupId} stats={data.stats.filter((s) => s.startupId === mode.startupId)} />;
      break;
    case "investing":
      content = <Investing progress={data.progress} timer={timer} now={now} hidden={hidden} />;
      break;
    case "investing-closed":
      content = <InvestingClosed progress={data.progress} hidden={hidden} />;
      break;
    case "reveal":
      content = <Reveal data={data} step={step} hidden={hidden} />;
      break;
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[rgb(5_5_10/0.7)] px-[5vw] py-[4vh]" data-mode={mode.kind}>
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-[2vh]">
          <Image src="/jva-logo-white.png" alt="Japan's Venture Academy" width={640} height={529} unoptimized className="h-[6vh] w-auto [filter:var(--logo-glow)]" />
          <p className="text-[2.4vh] font-bold tracking-[-0.01em]">Product Expo 2026</p>
        </div>
        <p className="rounded-full border border-line-2 px-[2vh] py-[0.8vh] text-[2vh] font-bold uppercase tracking-[0.3em] text-muted">
          {MODE_LABEL[mode.kind]}
          {hidden && " · numbers hidden"}
        </p>
      </header>
      <h1 className="sr-only">Stage: {MODE_LABEL[mode.kind]}</h1>
      <main className="flex min-h-0 flex-1 items-center justify-center">{content}</main>
      <footer className="flex justify-between text-[1.6vh] text-faint">
        <span>{error ? "⚠ Can't reach the event server. Retrying…" : "#JVAProductExpo"}</span>
        <span>H hide numbers · Space/→ next reveal · ← back · T timer · F fullscreen</span>
      </footer>
    </div>
  );
}
