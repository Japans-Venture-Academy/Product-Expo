"use client";

import Link from "next/link";
import { useState } from "react";

import { getMyGuesses, submitGuess } from "@/actions/guess";
import { Card, Loading, Notice, Page } from "@/components/ui";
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
          The answers are out! <Link href="/results" className="font-semibold underline">See your score</Link>
        </Notice>
      ) : (
        <Notice>Guessing is closed right now. Wait for the host to open it.</Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      {STARTUPS.map((startup) => (
        <Card key={startup.id}>
          <fieldset disabled={!open}>
            <legend className="text-lg font-semibold">{startup.name}</legend>
            <div className="mt-2 space-y-2">
              {startup.quizOptions.map((option, index) => {
                const selected = guesses[startup.id] === index;
                return (
                  <label
                    key={index}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${selected ? "border-indigo-600 bg-indigo-50" : "border-gray-200"} ${open ? "" : "cursor-default opacity-70"}`}
                  >
                    <input
                      type="radio"
                      name={startup.id}
                      className="mt-0.5"
                      checked={selected}
                      onChange={() => choose(startup.id, index)}
                    />
                    <span>{option}</span>
                  </label>
                );
              })}
            </div>
            {saving === startup.id && <p className="mt-2 text-xs text-gray-500">Saving…</p>}
          </fieldset>
        </Card>
      ))}
    </Page>
  );
}
