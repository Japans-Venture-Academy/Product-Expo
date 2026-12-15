"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import {
  adminLogout,
  closeRecallRound,
  deleteAttendee,
  formGroupsAction,
  getAdminOverview,
  openRecallRound,
  postAnnouncement,
  resetEvent,
  setCurrentPitch,
  setPhase,
  setQuestionStarred,
  setTimeline,
  type AdminOverview,
  type PhaseFlag,
} from "@/actions/admin";
import { Card, faintClass, inputClass, labelClass, Loading, mutedClass, Notice, Page, secondaryButtonClass } from "@/components/ui";
import { INVEST_REASONS } from "@/content/reasons";
import { STARTUPS } from "@/content/startups";
import { TIMELINE } from "@/content/timeline";
import { formatYen } from "@/lib/constants";
import { groupColor } from "@/lib/grouping";
import type { ActionResult } from "@/lib/types";
import { useVisiblePolling } from "@/lib/useEventState";

import { HostRemote } from "./HostRemote";

// The switches, in the order of the evening, with plain names. The button
// words stay the same (the e2e test clicks them).
const PHASES: { flag: PhaseFlag; name: string; what: string; on: string; off: string }[] = [
  { flag: "registration_open", name: "Join the Fund", what: "Phones can register with the event code.", on: "Open registration", off: "Close registration" },
  { flag: "guessing_open", name: "Deal Screening", what: "Phones can answer the screening questions. Closes at the first pitch.", on: "Open guessing", off: "Close guessing" },
  { flag: "qa_open", name: "Ask the Founder", what: "Phones can send questions to the team on stage.", on: "Open Q&A", off: "Close Q&A" },
  { flag: "investing_open", name: "Term Sheet", what: "Phones can invest. Can't open while a recall round is open.", on: "Open investing", off: "Close investing" },
  { flag: "quiz_revealed", name: "Screening answers", what: "Right answers and scores show on Exit Day.", on: "Reveal quiz", off: "Hide quiz results" },
  { flag: "investing_revealed", name: "Investment results", what: "Ranking and Audience Award on phones and the stage.", on: "Reveal investing", off: "Hide investing results" },
];

const startupName = (id: string | null) => STARTUPS.find((s) => s.id === id)?.name ?? "—";

function Dot({ on }: { on: boolean }) {
  return <span className={`inline-block size-2 shrink-0 rounded-full ${on ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" : "bg-white/20"}`} />;
}

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-3 mt-7 px-1">
      <h2 className="eyebrow !text-[12px] !text-white/75">{title}</h2>
      {hint && <p className={`mt-1 text-xs ${faintClass}`}>{hint}</p>}
    </div>
  );
}

export function AdminPanel() {
  const router = useRouter();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pitch, setPitch] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [resetText, setResetText] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await getAdminOverview();
      if (r.ok) setOverview(r.data);
      else if (r.code === "UNAUTHORIZED") router.refresh();
    } catch {
      // Next poll retries.
    }
  }, [router]);

  useVisiblePolling(load, 3000);

  async function run(fn: () => Promise<ActionResult<unknown>>, success?: string) {
    setBusy(true);
    setMessage(null);
    try {
      const r = await fn();
      setMessage(r.ok ? (success ? { tone: "success", text: success } : null) : { tone: "error", text: r.message });
    } catch {
      setMessage({ tone: "error", text: "Couldn't reach the server." });
    }
    await load();
    setBusy(false);
  }

  if (!overview) return <Page title="Admin"><Loading /></Page>;
  const { state, attendees, questions } = overview;
  const groupSizes = new Map<number, number>();
  for (const a of attendees) if (a.groupIndex !== null) groupSizes.set(a.groupIndex, (groupSizes.get(a.groupIndex) ?? 0) + 1);

  return (
    <Page title="Admin" eyebrow="Product Expo · control room">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      <p className="mb-3 px-1 text-sm tabular-nums text-white/75" data-testid="admin-counts">
        <b className="text-white">{attendees.length}</b> joined · <b className="text-white">{overview.guessers}</b> screened ·{" "}
        <b className="text-white">{overview.investors}</b> invested ·{" "}
        {overview.eventCodeSet ? (
          <>
            code set,{" "}
            <Link href="/stage" target="_blank" className="font-semibold text-jva-text underline underline-offset-3">
              stage page
            </Link>
          </>
        ) : (
          <span className="font-semibold text-jva-text">! EVENT_CODE is not set on the server: nobody can register.</span>
        )}
      </p>

      <HostRemote state={state} busy={busy} run={run} />

      <TimelineControl now={state.timeline_now} busy={busy} run={run} />

      <Card>
        <h2 className="mb-2 text-lg font-bold">Announcement</h2>
        <label htmlFor="announcement" className="sr-only">
          Announcement
        </label>
        <textarea
          id="announcement"
          className={`${inputClass} h-20`}
          maxLength={280}
          placeholder="Pops up on every phone"
          value={announcement}
          onChange={(e) => setAnnouncement(e.target.value)}
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className={`text-xs ${faintClass}`}>Last: {state.announcement ?? "—"}</span>
          <button
            type="button"
            className={secondaryButtonClass}
            disabled={busy || announcement.trim() === ""}
            onClick={() => run(() => postAnnouncement(announcement), "Announcement sent").then(() => setAnnouncement(""))}
          >
            Send announcement
          </button>
        </div>
      </Card>

      <SectionTitle title="From the room" />

      <Card>
        <h2 className="mb-2 text-lg font-bold">Questions ({questions.length})</h2>
        {questions.length === 0 && <p className={`text-sm ${faintClass}`}>None yet. They come in while Ask the Founder is on.</p>}
        <ul className="divide-y divide-white/[0.07]" aria-label="Questions">
          {questions.map((q) => (
            <li key={q.id} className={`flex items-start justify-between gap-2 py-2.5 ${q.starred ? "-mx-2 rounded-xl bg-amber-400/10 px-2" : ""}`}>
              <div className="text-sm">
                <p className={`text-xs ${faintClass}`}>
                  {startupName(q.startupId)} · {q.author}
                </p>
                <p>{q.body}</p>
              </div>
              <button type="button" className={secondaryButtonClass} disabled={busy} onClick={() => run(() => setQuestionStarred(q.id, !q.starred))}>
                {q.starred ? "★ Unstar" : "☆ Star"}
              </button>
            </li>
          ))}
        </ul>
      </Card>

      {/* Yen invested so far (2026-12-15). Phones see nothing per startup until the reveal, so this stays off the projector. */}
      <Card>
        <h2 className="mb-1 flex items-baseline justify-between gap-3 text-lg font-bold">
          Money invested
          <span className="tabular-nums" data-testid="admin-invested-total">
            {formatYen(overview.invested.total)}
          </span>
        </h2>
        <p className={`mb-2 text-xs ${faintClass}`}>Live, organizers only. Keep it off the projector until the reveal.</p>
        <ul className="divide-y divide-white/[0.07]" aria-label="Money invested">
          {overview.invested.byStartup.map((r) => {
            const startup = STARTUPS.find((s) => s.id === r.startupId);
            const share = overview.invested.total > 0 ? r.amount / overview.invested.total : 0;
            return (
              <li key={r.startupId} className="py-2 text-sm" data-testid={`invested-${r.startupId}`}>
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-bold">
                    {startupName(r.startupId)}{" "}
                    <span className={`text-xs font-normal ${mutedClass}`}>
                      {r.backers} {r.backers === 1 ? "backer" : "backers"}
                    </span>
                  </span>
                  <span className="tabular-nums">{formatYen(r.amount)}</span>
                </p>
                <span className="mt-1.5 block h-1.5 bg-white/[0.07]" aria-hidden="true">
                  <span className="block h-full" style={{ width: `${Math.round(share * 100)}%`, background: startup?.color }} />
                </span>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* One-tap reasons from the Term Sheet (approved 2026-12-11): counts only, for the founders after the event. */}
      <Card>
        <h2 className="mb-1 text-lg font-bold">Why they invested</h2>
        <p className={`mb-2 text-xs ${faintClass}`}>Optional, one reason per startup. Counts only people who still have money in that startup.</p>
        <ul className="divide-y divide-white/[0.07]" aria-label="Why they invested">
          {overview.reasons.map((r) => (
            <li key={r.startupId} className="py-2 text-sm" data-testid={`reasons-${r.startupId}`}>
              <p className="font-bold">
                {startupName(r.startupId)}{" "}
                <span className={`text-xs font-normal ${mutedClass}`}>
                  {r.answered} of {r.backers} backers answered
                </span>
              </p>
              <p className="tabular-nums">{INVEST_REASONS.map((x) => `${x.label} ${r.counts[x.id]}`).join(" · ")}</p>
            </li>
          ))}
        </ul>
      </Card>

      <SectionTitle title="Manual switches" hint="Only if the evening goes off-script. The Host remote reads these, so it keeps up." />

      <Card>
        <h2 className="mb-3 text-lg font-bold">Phases</h2>
        <ul className="divide-y divide-white/[0.07]">
          {PHASES.map(({ flag, name, what, on, off }) => {
            const value = state[flag];
            return (
              <li key={flag} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0 text-sm">
                  <span className="flex items-center gap-2 font-semibold">
                    <Dot on={value} />
                    {name}
                    <span className={`text-xs font-normal ${faintClass}`}>{value ? "on" : "off"}</span>
                  </span>
                  <span className={`mt-0.5 block text-xs ${faintClass}`}>{what}</span>
                </span>
                <button type="button" className={secondaryButtonClass} disabled={busy} onClick={() => run(() => setPhase(flag, !value))}>
                  {value ? off : on}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-bold">On stage: {startupName(state.current_pitch)}</h2>
        <div className="flex gap-2">
          <label htmlFor="pitch" className="sr-only">
            Current pitch
          </label>
          <select id="pitch" className={inputClass} value={pitch} onChange={(e) => setPitch(e.target.value)}>
            <option value="">No pitch</option>
            {STARTUPS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button type="button" className={secondaryButtonClass} disabled={busy} onClick={() => run(() => setCurrentPitch(pitch || null))}>
            Set pitch
          </button>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 text-lg font-bold">Recall rounds</h2>
        <p className={`mb-3 text-xs ${faintClass}`}>
          After each team&apos;s Q&amp;A: open its round, wait about 60–90 s, close it. Closing reveals the answers and adds the bonus: final.
        </p>
        {state.recall_round && (
          <p className="mb-3 text-sm font-semibold" data-testid="recall-answerers">
            {startupName(state.recall_round)} round open · {overview.recallAnswerers} answering
          </p>
        )}
        <ul className="space-y-2" aria-label="Recall rounds">
          {STARTUPS.map((s) => {
            const isOpen = state.recall_round === s.id;
            const closed = state.recall_closed.includes(s.id);
            return (
              <li key={s.id} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm">
                  <Dot on={isOpen} />
                  {s.name} · {isOpen ? "open" : closed ? "closed" : "not run"}
                </span>
                {isOpen ? (
                  <button type="button" className={secondaryButtonClass} disabled={busy} onClick={() => run(() => closeRecallRound(), `${s.name} round closed`)}>
                    Close recall round
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label={`Open recall round: ${s.name}`}
                    className={secondaryButtonClass}
                    disabled={busy || closed || state.recall_round !== null || state.investing_open}
                    onClick={() => run(() => openRecallRound(s.id), `${s.name} round open`)}
                  >
                    {closed ? "Closed" : "Open round"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <details className="admin-tools mt-7">
        <summary className="mb-3 cursor-pointer px-1">
          <span className="eyebrow !text-[12px] !text-white/75">Admin tools</span>
          <span className={`ml-2 text-xs ${faintClass}`}>attendees, groups, reset</span>
        </summary>

        <Card>
          <h2 className="mb-2 text-lg font-bold">Attendees ({attendees.length})</h2>
          <p className={`mb-1 text-xs ${faintClass}`}>Delete fake or test sign-ups. Their guesses, investments and questions go too.</p>
          <ul className="divide-y divide-white/[0.07]" aria-label="Attendees">
            {attendees.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <div>
                  <p className="font-medium">{a.name}</p>
                  <p className={`text-xs capitalize ${faintClass}`}>
                    {a.role}
                    {a.organization ? ` · ${a.organization}` : ""}
                    {a.startupId ? ` · ${startupName(a.startupId)}` : ""}
                    {a.groupIndex !== null ? ` · ${groupColor(a.groupIndex).name}` : ""}
                  </p>
                  {a.email && <p className={`break-all text-xs ${faintClass}`}>{a.email}</p>}
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${a.name}`}
                  className={secondaryButtonClass}
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(`Delete ${a.name}? Their guesses, investments and questions go too.`)) {
                      void run(() => deleteAttendee(a.id), `Deleted ${a.name}`);
                    }
                  }}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="mb-1 text-lg font-bold">Groups</h2>
          <p className={`mb-2 text-xs ${faintClass}`}>Not used on the night. Revealing is one-way: only a reset hides them again.</p>
          <p className={`mb-3 text-sm ${mutedClass}`}>
            {groupSizes.size === 0
              ? "Not formed yet."
              : [...groupSizes].sort(([a], [b]) => a - b).map(([g, n]) => `${groupColor(g).name}: ${n}`).join(" · ")}
          </p>
          <div className="flex gap-2">
            <button type="button" className={secondaryButtonClass} disabled={busy || state.groups_revealed} onClick={() => run(() => formGroupsAction(), "Groups formed")}>
              Form groups
            </button>
            <button
              type="button"
              className={secondaryButtonClass}
              disabled={busy || state.groups_revealed}
              onClick={() => run(() => setPhase("groups_revealed", true))}
            >
              {state.groups_revealed ? "Groups revealed" : "Reveal groups"}
            </button>
          </div>
        </Card>

        <Card className="border-jva-hi/45">
          <h2 className="mb-2 text-lg font-bold text-jva-text">Reset event</h2>
          <p className={`mb-3 text-sm ${mutedClass}`}>Deletes every attendee, guess, investment and question, and closes all phases.</p>
          <label htmlFor="reset-confirm" className={labelClass}>
            Type RESET to confirm
          </label>
          <div className="mt-1.5 flex gap-2">
            <input id="reset-confirm" className={inputClass} value={resetText} onChange={(e) => setResetText(e.target.value)} />
            <button
              type="button"
              className={secondaryButtonClass}
              disabled={busy || resetText !== "RESET"}
              onClick={() => run(() => resetEvent(resetText), "Event reset").then(() => setResetText(""))}
            >
              Reset event
            </button>
          </div>
        </Card>
      </details>

      <button type="button" className={`${secondaryButtonClass} mt-4 w-full`} onClick={() => run(adminLogout).then(() => router.refresh())}>
        Log out
      </button>
    </Page>
  );
}

// The phones' timeline (Up next on the badge page, the rocket on /timeline).
// The Host remote moves it; tap an item to put it there by hand.
function TimelineControl({
  now,
  busy,
  run,
}: {
  now: number | null;
  busy: boolean;
  run: (fn: () => Promise<ActionResult<unknown>>, success?: string) => Promise<void>;
}) {
  const over = now !== null && now >= TIMELINE.length;
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">Timeline on phones</h2>
        <Link href="/timeline" target="_blank" className={`text-xs underline underline-offset-3 ${faintClass}`}>
          open
        </Link>
      </div>
      <p className={`mt-1 text-xs ${faintClass}`}>The Host remote moves it. If the evening runs differently, tap what is happening now.</p>
      <ol className="mt-3 space-y-1.5" aria-label="Timeline on phones">
        {TIMELINE.map((item, i) => {
          const current = now === i;
          return (
            <li key={item.time}>
              <button
                type="button"
                aria-pressed={current}
                disabled={busy || current}
                onClick={() => run(() => setTimeline(i), `Timeline: ${item.title}`)}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm ${current ? "btn-cta text-white" : "btn-ghost text-white/80"} ${now !== null && i < now ? "opacity-55" : ""}`}
              >
                <span className="font-mono text-xs tabular-nums">{item.time}</span>
                <span className="flex-1 font-medium">{item.title}</span>
                {current && <span className="font-[family-name:var(--font-label)] text-[10px] uppercase tracking-wider">Now</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-2 flex justify-between gap-2">
        <button type="button" className={secondaryButtonClass} disabled={busy || now === null} onClick={() => run(() => setTimeline(null), "Timeline: not started")}>
          Not started
        </button>
        <button type="button" className={secondaryButtonClass} disabled={busy || over} onClick={() => run(() => setTimeline(TIMELINE.length), "Timeline: that's a wrap")}>
          {over ? "Ended" : "End: that's a wrap"}
        </button>
      </div>
    </Card>
  );
}
