"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { getMe } from "@/actions/attendee";
import { CockpitRoom } from "@/components/cockpit/CockpitRoom";
import { GeneralHolo } from "@/components/cockpit/GeneralHolo";
import { ExitDay } from "@/components/ExitDay";
import { MeetYourMatch } from "@/components/MeetYourMatch";
import { Stamps } from "@/components/Stamps";
import { Notice } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { EVENT_TZ } from "@/content/timeline";
import { useAttendeeQuery } from "@/lib/identity";
import { launchedKey, useStoredValue } from "@/lib/storage";
import { useEventState } from "@/lib/useEventState";

// The badge page is a room in the rocket: the page sits on the big screen of
// a dark cockpit, with the astronaut at the desk in front of it. The screen is
// a little computer with three tabs: Mission (you, where each part of the
// evening stands, your stamps), Crew (Meet your match) and Results
// (Exit Day). "See results" links open /dashboard#results.

type Tab = "mission" | "crew" | "results";
const TABS: { id: Tab; label: string }[] = [
  { id: "mission", label: "Mission" },
  { id: "crew", label: "Crew" },
  { id: "results", label: "Results" },
];

/** The venue's time (HH:MM), ticking; empty until the page is on the phone. */
function useVenueClock() {
  const [clock, setClock] = useState("");
  useEffect(() => {
    const format = new Intl.DateTimeFormat("en-GB", { timeZone: EVENT_TZ, hour: "2-digit", minute: "2-digit" });
    const tick = () => setClock(format.format(new Date()));
    tick();
    const timer = setInterval(tick, 10_000);
    return () => clearInterval(timer);
  }, []);
  return clock;
}

function TopBar({ tab, onTab, resultsReady }: { tab: Tab; onTab: (tab: Tab) => void; resultsReady: boolean }) {
  const clock = useVenueClock();
  return (
    <>
      <div className="ck-sys" aria-hidden="true">
        <span>
          JVA<span className="ck-sys-dim">·</span>OS<span className="ck-cursor" />
        </span>
        <span className="ck-sys-dim">
          <span className="ck-sys-link" /> Link {clock && <>· {clock}</>}
        </span>
      </div>
      <div className="ck-tabs" role="tablist" aria-label="Dashboard terminal">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`ck-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="ck-view"
            className="ck-tab"
            onClick={() => onTab(t.id)}
          >
            <small aria-hidden="true">F{i + 1}</small>
            {t.label}
            {t.id === "results" && resultsReady && <span className="ck-tab-ping" aria-label="(ready)" />}
          </button>
        ))}
      </div>
    </>
  );
}

function LogRow({ n, label, status, live = false, href, onClick }: { n: number; label: string; status: string; live?: boolean; href?: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="ck-log-n">{String(n).padStart(2, "0")}</span>
      <span className="ck-log-name">{label}</span>
      <span className="ck-log-val">
        {live && <span className="live-dot" aria-hidden="true" />}
        {status}
      </span>
      <svg className="ck-log-go" viewBox="0 0 4 7" aria-hidden="true" shapeRendering="crispEdges">
        <path d="M0 0h1v1H0zM0 1h2v1H0zM0 2h3v1H0zM0 3h4v1H0zM0 4h3v1H0zM0 5h2v1H0zM0 6h1v1H0z" />
      </svg>
    </>
  );
  return (
    <li className={live ? "is-live" : undefined}>
      {href ? (
        <Link href={href}>{inner}</Link>
      ) : (
        <button type="button" onClick={onClick}>
          {inner}
        </button>
      )}
    </li>
  );
}

export default function DashboardPage() {
  const { result } = useAttendeeQuery(getMe);
  const { state } = useEventState();
  const [tab, setTab] = useState<Tab>("mission");

  // "See results" links open this page on the Results tab (#results), and so
  // does #share (the launch pad's Wrapped stories: Wrapped scrolls to the image).
  // Runs again each time the page is shown (Cache Components keeps it mounted).
  useEffect(() => {
    const pick = () => setTab(window.location.hash === "#results" || window.location.hash === "#share" ? "results" : "mission");
    pick();
    window.addEventListener("hashchange", pick);
    return () => window.removeEventListener("hashchange", pick);
  }, []);

  function open(next: Tab) {
    setTab(next);
    history.replaceState(history.state, "", next === "results" ? "#results" : window.location.pathname);
  }

  const resultsReady = !!(state?.quiz_revealed || state?.investing_revealed);
  // The end of the evening (2026-12-15): once the rocket has lifted off, the
  // phone stays in here (no Exit), and the General calls in with his farewell.
  const revealed = !!state?.investing_revealed;
  const launched = useStoredValue(state ? launchedKey(state.event_epoch) : null) === "1";
  const top = <TopBar tab={tab} onTab={open} resultsReady={resultsReady} />;

  let body: ReactNode;
  // While it loads: one line in the screen's own glowing type, not the app's
  // plain loading skeleton.
  if (!result)
    body = (
      <p className="ck-label" role="status">
        Loading…
      </p>
    );
  else if (!result.ok) body = <Notice tone="error">{result.message}</Notice>;
  else if (tab === "crew") {
    body = <MeetYourMatch />;
  } else if (tab === "results") {
    body = <ExitDay quizRevealed={!!state?.quiz_revealed} investingRevealed={!!state?.investing_revealed} />;
  } else {
    const me = result.data;
    const pitching = STARTUPS.find((s) => s.id === state?.current_pitch);
    const recall = STARTUPS.find((s) => s.id === state?.recall_round);
    const roundsDone = state?.recall_closed.length ?? 0;
    // "Closed" only once the evening has moved past a part; before that it's "Later".
    const pitchesStarted = !!state && (state.current_pitch !== null || roundsDone > 0 || state.investing_open || state.quiz_revealed || state.investing_revealed);
    const investingDone = !!state && (state.quiz_revealed || state.investing_revealed);
    body = (
      <>
        <header className="ck-frame">
          <p className="ck-label">
            <span className="capitalize">{me.role}</span>
            {me.organization ? ` · ${me.organization}` : ""}
          </p>
          <h1 className="title-dot ck-title">Hi, {me.name}</h1>
          {me.startupName && <p className="ck-who">Pitching with {me.startupName}</p>}
          {me.intro && <p className="ck-intro">“{me.intro}”</p>}
          {me.sectors.length > 0 && (
            <p className="ck-tags" aria-label={`Interests: ${me.sectors.join(", ")}`}>
              {me.sectors.join(" / ")}
            </p>
          )}
        </header>

        <h2 className="ck-sec">Mission log</h2>
        <ul className="ck-log">
          <LogRow
            n={1}
            href="/guess"
            label="Deal Screening"
            status={state?.guessing_open ? "Open" : state?.quiz_revealed ? "Revealed" : pitchesStarted ? "Closed" : "Later"}
            live={!!state?.guessing_open}
          />
          <LogRow n={2} href="/pitch" label="Pitch Meeting" status={pitching?.name ?? "Standby"} live={!!pitching} />
          <LogRow
            n={3}
            href="/guess"
            label="Recall rounds"
            status={recall ? `${recall.name} open` : roundsDone > 0 ? `${roundsDone}/${STARTUPS.length} done` : "Later"}
            live={!!recall}
          />
          <LogRow
            n={4}
            href="/invest"
            label="Term Sheet"
            status={state?.investing_open ? "Open" : state?.investing_revealed ? "Revealed" : investingDone ? "Closed" : "Later"}
            live={!!state?.investing_open}
          />
          <LogRow n={5} onClick={() => open("results")} label="Exit Day" status={resultsReady ? "Ready" : "Later"} />
        </ul>

        <Stamps />
      </>
    );
  }

  return (
    <CockpitRoom top={top} view={tab} exit={!(revealed && launched)}>
      {revealed && result?.ok && <GeneralHolo />}
      <main id="ck-view" role="tabpanel" aria-labelledby={`ck-tab-${tab}`} className="ck-view" key={tab}>
        {body}
      </main>
    </CockpitRoom>
  );
}
