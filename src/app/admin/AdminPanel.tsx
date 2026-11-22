"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import {
  adminLogout,
  deleteAttendee,
  formGroupsAction,
  getAdminOverview,
  postAnnouncement,
  resetEvent,
  setCurrentPitch,
  setPhase,
  setQuestionStarred,
  type AdminOverview,
  type PhaseFlag,
} from "@/actions/admin";
import { Card, inputClass, Loading, Notice, Page, secondaryButtonClass } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { groupColor } from "@/lib/grouping";
import type { ActionResult } from "@/lib/types";
import { useVisiblePolling } from "@/lib/useEventState";

const PHASES: { flag: PhaseFlag; on: string; off: string; oneWay?: boolean }[] = [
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
    <Page title="Admin">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      <Card>
        <p className="text-sm text-gray-600">
          {attendees.length} registered · {overview.guessers} guessed · {overview.investors} invested
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">Phases</h2>
        <ul className="space-y-2">
          {PHASES.map(({ flag, on, off, oneWay }) => {
            const value = state[flag];
            return (
              <li key={flag} className="flex items-center justify-between gap-2">
                <span className="text-sm">
                  <span className={`mr-2 inline-block h-2 w-2 rounded-full ${value ? "bg-green-500" : "bg-gray-300"}`} />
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
        <h2 className="mb-2 font-semibold">Current pitch: {startupName(state.current_pitch)}</h2>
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
        <h2 className="mb-2 font-semibold">Announcement</h2>
        <label htmlFor="announcement" className="sr-only">
          Announcement
        </label>
        <textarea id="announcement" className={`${inputClass} h-20`} maxLength={280} value={announcement} onChange={(e) => setAnnouncement(e.target.value)} />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-xs text-gray-500">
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
        <h2 className="mb-2 font-semibold">Groups</h2>
        <p className="mb-2 text-sm text-gray-600">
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
        <h2 className="mb-2 font-semibold">Questions ({questions.length})</h2>
        <ul className="divide-y divide-gray-100" aria-label="Questions">
          {questions.map((q) => (
            <li key={q.id} className="flex items-start justify-between gap-2 py-2">
              <div className="text-sm">
                <p className="text-xs text-gray-500">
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

      <Card>
        <h2 className="mb-2 font-semibold">Attendees ({attendees.length})</h2>
        <ul className="divide-y divide-gray-100" aria-label="Attendees">
          {attendees.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <div>
                <p className="font-medium">{a.name}</p>
                <p className="text-xs capitalize text-gray-500">
                  {a.role}
                  {a.organization ? ` · ${a.organization}` : ""}
                  {a.startupId ? ` · ${startupName(a.startupId)}` : ""}
                  {a.groupIndex !== null ? ` · ${groupColor(a.groupIndex).name}` : ""}
                </p>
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

      <Card className="border-red-200">
        <h2 className="mb-2 font-semibold text-red-700">Reset event</h2>
        <p className="mb-2 text-sm text-gray-600">Deletes every attendee, guess, investment and question, and closes all phases.</p>
        <label htmlFor="reset-confirm" className="text-sm">
          Type RESET to confirm
        </label>
        <div className="mt-1 flex gap-2">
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
