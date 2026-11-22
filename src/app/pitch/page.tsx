"use client";

import { useState, type FormEvent } from "react";

import { askQuestion } from "@/actions/qa";
import { buttonClass, Card, inputClass, Loading, Notice, Page } from "@/components/ui";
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

  if (!state || !token) return <Page title="Now pitching"><Loading /></Page>;
  const startup = STARTUPS.find((s) => s.id === state.current_pitch);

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
    <Page title="Now pitching">
      <Card>
        {startup ? (
          <>
            <p className="text-2xl font-bold">{startup.name}</p>
            <p className="mt-1 text-sm text-gray-600">{startup.sectors.join(" · ")}</p>
          </>
        ) : (
          <p className="text-gray-600">No pitch on stage right now.</p>
        )}
      </Card>

      {state.qa_open && startup ? (
        <Card>
          <form onSubmit={onSubmit}>
            <label htmlFor="question" className="block font-semibold">
              Ask {startup.name} a question
            </label>
            <textarea
              id="question"
              className={`${inputClass} mt-2 h-28`}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={280}
            />
            <p className="mb-3 text-right text-xs text-gray-500">{body.length}/280</p>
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
