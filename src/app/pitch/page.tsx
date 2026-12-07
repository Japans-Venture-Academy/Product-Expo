"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { askQuestion } from "@/actions/qa";
import { buttonClass, Card, inputClass, linkClass, Loading, Notice, Page, Pill } from "@/components/ui";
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
      <Card>
        {startup ? (
          <>
            <Pill tone="live">On stage</Pill>
            <p className="mt-4 text-[2.6rem] font-black leading-none tracking-[-0.045em] [text-shadow:0_0_30px_rgb(255_60_40/0.35)]">{startup.name}</p>
            <p className="mt-3 text-[13px] font-bold uppercase tracking-[0.28em] text-brand-text">{startup.sectors.join(" · ")}</p>
          </>
        ) : (
          <p className="text-muted">No pitch on stage right now.</p>
        )}
      </Card>

      {state.qa_open && startup ? (
        <Card>
          <form onSubmit={onSubmit}>
            <label htmlFor="question" className="block text-lg font-bold">
              Ask the Founder
            </label>
            <p className="text-sm text-muted">Your question goes to {startup.name}.</p>
            <textarea
              id="question"
              className={`${inputClass} mt-2 h-28`}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={280}
            />
            <p className="mb-3 mt-1 text-right text-xs tabular-nums text-muted">{body.length}/280</p>
            <button type="submit" className={buttonClass} disabled={sending || body.trim() === ""}>
              {sending ? "Sending…" : "Send question"}
            </button>
          </form>
        </Card>
      ) : (
        <Notice>Questions open during each pitch&apos;s Q&amp;A.</Notice>
      )}
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
    </Page>
  );
}
