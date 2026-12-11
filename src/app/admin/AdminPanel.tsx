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
  type AdminOverview,
  type PhaseFlag,
} from "@/actions/admin";
import { Card, faintClass, inputClass, labelClass, Loading, mutedClass, Notice, Page, secondaryButtonClass } from "@/components/ui";
import { INVEST_REASONS } from "@/content/reasons";
import { STARTUPS } from "@/content/startups";
import { groupColor } from "@/lib/grouping";
import type { ActionResult } from "@/lib/types";
import { useVisiblePolling } from "@/lib/useEventState";

import { HostRemote } from "./HostRemote";

const PHASES: { flag: PhaseFlag; on: string; off: string; oneWay?: boolean }[] = [
  { flag: "registration_open", on: "Open registration", off: "Close registration" },
  { flag: "guessing_open", on: "Open guessing", off: "Close guessing" },
  { flag: "quiz_revealed", on: "Reveal quiz", off: "Hide quiz results" },
  { flag: "qa_open", on: "Open Q&A", off: "Close Q&A" },
  { flag: "investing_open", on: "Open investing", off: "Close investing" },
  { flag: "investing_revealed", on: "Reveal investing", off: "Hide investing results" },
  // Groups can't be hidden again once people have seen them (R7/D19).
  { flag: "groups_revealed", on: "Reveal groups", off: "Groups revealed", oneWay: true },
];

const startupName = (id: string | null) => STARTUPS.find((s) => s.id === id)?.name ?? "—";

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

      <HostRemote state={state} busy={busy} run={run} />

      <Card>
        <p className="text-sm tabular-nums text-white/75">
          {attendees.length} registered · {overview.guessers} guessed · {overview.investors} invested
        </p>
        {overview.eventCodeSet ? (
          <p className="mt-2 text-sm text-white/60">
            Event code is set. It&apos;s shown with the QR on the{" "}
            <Link href="/stage" target="_blank" className="font-semibold text-jva-text underline underline-offset-3">
              stage page
            </Link>{" "}
            (projector laptop, admin login).
          </p>
        ) : (
          <p className="mt-2 text-sm font-semibold text-jva-text">! EVENT_CODE is not set on the server: nobody can register.</p>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Phases</h2>
        <ul className="space-y-2">
          {PHASES.map(({ flag, on, off, oneWay }) => {
            const value = state[flag];
            return (
              <li key={flag} className="flex items-center justify-between gap-2">
                <span className="flex items-center text-sm capitalize">
                  <span className={`mr-2.5 inline-block h-2 w-2 rounded-full ${value ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" : "bg-white/20"}`} />
                  {flag.replace("_", " ")}
                </span>
                <button
                  type="button"
                  className={secondaryButtonClass}
                  disabled={busy || (oneWay && value)}
                  onClick={() => run(() => setPhase(flag, !value))}
                >
                  {value ? off : on}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Current pitch: {startupName(state.current_pitch)}</h2>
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
        <h2 className="mb-3 text-lg font-bold">Recall rounds</h2>
        <p className="mb-3 text-sm text-white/60">
          After each team&apos;s Q&amp;A: open its round (phones get an announcement), wait about 60–90 s, then close it. Closing
          reveals the answers and adds the bonus. Closed is final. Investing can&apos;t open while a round is open.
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
                <span className="text-sm">
                  <span
                    className={`mr-2 inline-block size-2 rounded-full ${isOpen ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" : closed ? "bg-white/60" : "bg-white/25"}`}
                  />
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

      <Card>
        <h2 className="mb-3 text-lg font-bold">Announcement</h2>
        <label htmlFor="announcement" className="sr-only">
          Announcement
        </label>
        <textarea id="announcement" className={`${inputClass} h-20`} maxLength={280} value={announcement} onChange={(e) => setAnnouncement(e.target.value)} />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className={`text-xs ${faintClass}`}>
            Last (#{state.announcement_seq}): {state.announcement ?? "—"}
          </span>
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

      <Card>
        <h2 className="mb-2 text-lg font-bold">Groups</h2>
        <p className={`mb-3 text-sm ${mutedClass}`}>
          {groupSizes.size === 0
            ? "Not formed yet."
            : [...groupSizes].sort(([a], [b]) => a - b).map(([g, n]) => `${groupColor(g).name}: ${n}`).join(" · ")}
        </p>
        <button
          type="button"
          className={secondaryButtonClass}
          disabled={busy || state.groups_revealed}
          onClick={() => run(() => formGroupsAction(), "Groups formed")}
        >
          Form groups
        </button>
      </Card>

      <Card>
        <h2 className="mb-2 text-lg font-bold">Questions ({questions.length})</h2>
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

      <Card>
        <h2 className="mb-2 text-lg font-bold">Attendees ({attendees.length})</h2>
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

      <button type="button" className={`${secondaryButtonClass} w-full`} onClick={() => run(adminLogout).then(() => router.refresh())}>
        Log out
      </button>
    </Page>
  );
}
