"use client";

import Link from "next/link";
import { useState } from "react";

import { getMyGuesses, submitGuess } from "@/actions/guess";
import { Card, faintClass, linkClass, Loading, Notice, Page } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { useAttendeeQuery, useResultHandler } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

export default function GuessPage() {
  const { token, result } = useAttendeeQuery(getMyGuesses);
  const { state } = useEventState();
  const handle = useResultHandler();
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  if (!result || !state) return <Page title="What do they do?"><Loading /></Page>;
  if (!result.ok) return <Page title="What do they do?"><Notice tone="error">{result.message}</Notice></Page>;

  const guesses = { ...result.data, ...picked };
  const open = state.guessing_open;

  async function choose(startupId: string, optionIndex: number) {
    if (!token) return;
    setSaving(startupId);
    setError(null);
    const previous = picked[startupId];
    setPicked((p) => ({ ...p, [startupId]: optionIndex }));
    try {
      const r = handle(await submitGuess(token, startupId, optionIndex));
      if (!r.ok) {
        setError(r.message);
        setPicked((p) => ({ ...p, [startupId]: previous }));
      }
    } catch {
      setError("Couldn't save. Please try again.");
      setPicked((p) => ({ ...p, [startupId]: previous }));
    }
    setSaving(null);
  }

  const answered = STARTUPS.filter((s) => guesses[s.id] !== undefined).length;

  return (
    <Page title="What do they do?">
      {open ? (
        <Notice>
          Pick the true description for each startup. You can change your answers until the quiz closes. ({answered}/{STARTUPS.length} answered)
        </Notice>
      ) : state.quiz_revealed ? (
        <Notice tone="success">
          The answers are out! <Link href="/results" className={linkClass}>See your score</Link>
        </Notice>
      ) : (
        <Notice>Guessing is closed right now. Wait for the host to open it.</Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      {/* progress through the five startups */}
      <div className="mb-4 flex gap-1.5" aria-hidden="true">
        {STARTUPS.map((s) => (
          <span
            key={s.id}
            className={`h-1 flex-1 rounded-full transition-colors duration-500 ${guesses[s.id] !== undefined ? "bg-gradient-to-r from-orange to-jva shadow-[0_0_8px_rgba(255,60,40,0.6)]" : "bg-white/10"}`}
          />
        ))}
      </div>

      {STARTUPS.map((startup, n) => (
        <Card key={startup.id}>
          <fieldset disabled={!open}>
            <legend className="flex w-full items-baseline gap-2.5 text-xl font-bold tracking-tight">
              <span aria-hidden="true" className="font-mono text-xs font-medium text-jva-text">
                {String(n + 1).padStart(2, "0")}
              </span>
              {startup.name}
            </legend>
            <div className="mt-3 space-y-2">
              {startup.quizOptions.map((option, index) => {
                const selected = guesses[startup.id] === index;
                return (
                  <label
                    key={index}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-sm leading-relaxed transition-colors ${
                      selected
                        ? "border-jva-hi/75 bg-jva/[0.16] text-white shadow-[0_0_22px_-10px_rgba(255,40,30,0.9)]"
                        : "border-white/10 bg-white/[0.025] text-white/75"
                    } ${open ? "" : "cursor-default opacity-60"}`}
                  >
                    <input
                      type="radio"
                      name={startup.id}
                      className="mt-1 h-4 w-4 shrink-0 accent-jva"
                      checked={selected}
                      onChange={() => choose(startup.id, index)}
                    />
                    <span>{option}</span>
                  </label>
                );
              })}
            </div>
            {saving === startup.id && <p className={`mt-2 text-xs ${faintClass}`}>Saving…</p>}
          </fieldset>
        </Card>
      ))}
    </Page>
  );
}
