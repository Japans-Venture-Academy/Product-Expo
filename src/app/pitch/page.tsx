"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { askQuestion } from "@/actions/qa";
import { buttonClass, Card, faintClass, inputClass, linkClass, Loading, mutedClass, Notice, Page, Waiting } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { useDeviceToken, useResultHandler } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

export default function PitchPage() {
  const token = useDeviceToken();
  const { state } = useEventState();
  const handle = useResultHandler();
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  if (!state || !token) return <Page title="Pitch Meeting"><Loading /></Page>;
  const startup = STARTUPS.find((s) => s.id === state.current_pitch);
  const recall = STARTUPS.find((s) => s.id === state.recall_round);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token) return;
    setSending(true);
    setNotice(null);
    try {
      const r = handle(await askQuestion(token, body));
      if (r.ok) {
        setBody("");
        setNotice({ tone: "success", text: "Question sent!" });
      } else {
        setNotice({ tone: "error", text: r.fieldErrors?.body ?? r.message });
      }
    } catch {
      setNotice({ tone: "error", text: "Couldn't send. Please try again." });
    }
    setSending(false);
  }

  return (
    <Page title="Pitch Meeting">
      {recall && (
        <Notice tone="success">
          Recall round open: {recall.name}.{" "}
          <Link href="/guess" className={`font-semibold ${linkClass}`}>
            Answer now to earn extra capital
          </Link>
        </Notice>
      )}
      <Card live={!!startup} className="py-6">
        {startup ? (
          <>
            <p className="eyebrow flex items-center gap-2.5">
              <span className="live-dot" aria-hidden="true" /> On stage
            </p>
            <p className="grad-text mt-3 pb-1 text-4xl font-black tracking-[-0.04em]">{startup.name}</p>
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Sectors">
              {startup.sectors.map((s) => (
                <li key={s} className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-xs text-white/70">
                  {s}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className={mutedClass}>No pitch on stage right now.</p>
        )}
      </Card>

      {state.qa_open && startup ? (
        <Card>
          <form onSubmit={onSubmit}>
            <label htmlFor="question" className="block text-lg font-bold">
              Ask the Founder
            </label>
            <p className={`text-sm ${mutedClass}`}>Your question goes to {startup.name}.</p>
            <textarea
              id="question"
              className={`${inputClass} mt-3 h-28 resize-none`}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={280}
            />
            <p className={`mb-3 mt-1 text-right text-xs tabular-nums ${body.length > 250 ? "text-jva-text" : faintClass}`}>{body.length}/280</p>
            <button type="submit" className={buttonClass} disabled={sending || body.trim() === ""}>
              {sending ? "Sending…" : "Send question"}
            </button>
          </form>
        </Card>
      ) : (
        <Waiting title="Q&A is closed">Questions open during each pitch&apos;s Q&amp;A.</Waiting>
      )}
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
    </Page>
  );
}
