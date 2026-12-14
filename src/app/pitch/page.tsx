"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

import { askQuestion } from "@/actions/qa";
import { Officer } from "@/components/comms/art";
import { CommsRoom } from "@/components/comms/CommsRoom";
import type { Comms } from "@/components/comms/room";
import { buttonClass } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { useDeviceToken, useResultHandler } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

// The Pitch Meeting is the comms deck, a room in the rocket like the badge
// cockpit and the fuel bay: the astronaut at his desk sends questions to
// Command Center. Top to bottom: the HUD with the ON AIR sign, the wall screen
// (Command Center's live feed: who is on stage), the terminal on his desk (the
// question box), then the desk itself with the microphone (tapping it only
// puts the cursor in the box: no recording) and the Exit. It all fits one
// phone screen: the terminal fills what's left and the question box grows in it.
// No tab bar here (BottomNav). Room: src/components/comms/. Styles: cd- classes.

type Notice = { tone: "success" | "error"; text: string };

export default function PitchPage() {
  const token = useDeviceToken();
  const { state } = useEventState();
  const handle = useResultHandler();
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [sending, setSending] = useState(false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const comms = useRef<Comms | null>(null);

  const startup = STARTUPS.find((s) => s.id === state?.current_pitch);
  const recall = STARTUPS.find((s) => s.id === state?.recall_round);
  const ready = !!state && !!token;
  const open = !!state?.qa_open && !!startup;
  const sent = notice?.tone === "success";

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
        comms.current?.cheer();
      } else {
        setNotice({ tone: "error", text: r.fieldErrors?.body ?? r.message });
      }
    } catch {
      setNotice({ tone: "error", text: "Couldn't send. Please try again." });
    }
    setSending(false);
  }

  const officerSays = sent ? "Copy that. Message received." : open ? "Send us your question, astronaut." : "Stand by, astronaut.";
  const error = notice?.tone === "error" && (
    <p role="alert" className="cd-error">
      {notice.text}
    </p>
  );

  return (
    <CommsRoom
      onAir={open}
      alert={!!recall}
      mic={!ready ? "loading" : open ? "open" : "closed"}
      onMic={() => fieldRef.current?.focus()}
      commsRef={comms}
    >
      <header className="fb-panel cd-hud">
        <div className="cd-hud-text">
          <p className="fb-eyebrow">
            JVA <span className="text-jva-text">·</span> Comms deck
          </p>
          <h1 className="title-dot fb-title cd-title">Pitch Meeting</h1>
        </div>
        <p className={`cd-onair${open ? " cd-onair-on" : ""}`} data-cd-light={open ? "" : undefined}>
          <span className="cd-onair-lamp" aria-hidden="true" />
          {open ? "On air" : "Off air"}
        </p>
      </header>

      {/* The wall screen: Command Center's live feed */}
      <section className={`cd-screen cd-feed${sent ? " cd-feed-rx" : ""}`} data-cd-screen="feed" aria-label="Command Center">
        <div className="cd-feed-top">
          <p className="cd-eyebrow">Command Center</p>
          {startup && (
            <p className="cd-live">
              <span className="cd-rec" aria-hidden="true" />
              Live feed
            </p>
          )}
        </div>
        {!ready ? (
          <div className="cd-bars" aria-hidden="true" />
        ) : startup ? (
          <>
            <div className="cd-feed-body">
              <div className="cd-cam">
                <Officer />
              </div>
              <div className="cd-feed-info">
                <p className="cd-onstage">On stage</p>
                <p className="cd-startup">{startup.name}</p>
                <ul className="cd-sectors" aria-label="Sectors">
                  {startup.sectors.map((s) => (
                    <li key={s} className="px-chip">
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="cd-caption">
              <span className="cd-caption-who">CMD</span>“{officerSays}”
            </p>
          </>
        ) : (
          <div className="cd-bars">
            <div className="cd-bars-box">
              <p className="cd-bars-title">No pitch on stage right now.</p>
              <p className="cd-bars-sub">Stand by, astronaut.</p>
            </div>
          </div>
        )}
        <div className="cd-glass" aria-hidden="true" />
      </section>

      {/* The terminal on his desk: the question box */}
      <section className="cd-screen cd-term" data-cd-screen="term">
        <p className="cd-eyebrow cd-term-top">
          Uplink terminal <span className="cd-term-dot">·</span> {open ? "channel open" : "channel closed"}
        </p>
        {recall && (
          <div className="cd-alert" role="status" data-cd-light="">
            <p className="cd-alert-label">
              <span className="cd-alert-lamp" aria-hidden="true" />
              Red alert
            </p>
            <p className="cd-alert-text">Recall round open: {recall.name}.</p>
            <Link href="/guess" className="cd-alert-link">
              Answer now to earn extra capital
            </Link>
          </div>
        )}
        {!ready ? (
          <p className="cd-term-sub" role="status">
            Connecting…
          </p>
        ) : state.qa_open && startup ? (
          <form onSubmit={onSubmit}>
            <label htmlFor="question" className="cd-term-title">
              Ask the Founder
            </label>
            <p className="cd-term-sub">Your question goes to {startup.name}.</p>
            <textarea
              ref={fieldRef}
              id="question"
              className="cd-field"
              placeholder="Type your question…"
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (notice) setNotice(null);
                comms.current?.typing();
              }}
              maxLength={280}
            />
            <div className="cd-status-row">
              <p role="status" className={`cd-status${sent ? " cd-status-sent" : ""}`}>
                {sent ? notice.text : "Channel open"}
              </p>
              <p className={`cd-count${body.length > 250 ? " cd-count-high" : ""}`}>{body.length}/280</p>
            </div>
            <button type="submit" className={buttonClass} disabled={sending || body.trim() === ""}>
              {sending ? "Sending…" : "Send question"}
            </button>
            {error}
          </form>
        ) : (
          <div className="cd-term-closed">
            <h2 className="cd-term-title">Q&amp;A is closed.</h2>
            <p className="cd-term-sub">Questions open during each pitch&apos;s Q&amp;A.</p>
            {sent && (
              <p role="status" className="cd-status cd-status-sent cd-closed-sent">
                {notice.text}
              </p>
            )}
            {error}
            <p className="cd-prompt" aria-hidden="true">
              &gt; console on standby<span className="cd-cursor" />
            </p>
          </div>
        )}
        <div className="cd-glass" aria-hidden="true" />
      </section>
    </CommsRoom>
  );
}
