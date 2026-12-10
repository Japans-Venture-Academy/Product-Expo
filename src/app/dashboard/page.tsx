"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { getMe } from "@/actions/attendee";
import { MeetYourMatch } from "@/components/MeetYourMatch";
import { MyQrCard } from "@/components/MyQrCard";
import { CockpitRoom } from "@/components/cockpit/CockpitRoom";
import { Stamps } from "@/components/Stamps";
import { Card, linkClass, Loading, mutedClass, Notice } from "@/components/ui";
import { UpNext } from "@/components/UpNext";
import { INTERNSHIPS } from "@/content/internships";
import { STARTUPS } from "@/content/startups";
import { useAttendeeQuery } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

function StatusRow({ href, label, status, live = false }: { href: string; label: string; status: string; live?: boolean }) {
  return (
    <li>
      <Link href={href} className="group flex items-center justify-between gap-3 py-3.5">
        <span className="font-medium">{label}</span>
        <span
          className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium ${
            live ? "border-jva-hi/60 bg-jva/20 text-white" : "border-white/10 bg-white/[0.03] text-white/55"
          }`}
        >
          {live && <span className="live-dot" aria-hidden="true" />}
          {status} <span aria-hidden="true" className="text-white/40 transition-transform group-active:translate-x-0.5">›</span>
        </span>
      </Link>
    </li>
  );
}

// The badge page is a room in the rocket: the page sits on the big screen of
// a dark cockpit, with the astronaut at the desk in front of it.
function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <CockpitRoom>
      <main>
        <header className="mb-4">
          <p className="ck-eyebrow">
            JVA <span className="text-jva-text">·</span> Badge terminal<span className="ck-cursor" aria-hidden="true" />
          </p>
          <h1 className="title-dot ck-title">{title}</h1>
        </header>
        {children}
      </main>
    </CockpitRoom>
  );
}

export default function DashboardPage() {
  const { result } = useAttendeeQuery(getMe);
  const { state } = useEventState();

  if (!result) return <Screen title="Your Expo"><Loading /></Screen>;
  if (!result.ok) return <Screen title="Your Expo"><Notice tone="error">{result.message}</Notice></Screen>;
  const me = result.data;
  const pitching = STARTUPS.find((s) => s.id === state?.current_pitch);
  const recall = STARTUPS.find((s) => s.id === state?.recall_round);
  const roundsDone = state?.recall_closed.length ?? 0;

  return (
    <Screen title={`Hi, ${me.name}`}>
      <UpNext />
      <Stamps />

      <Card>
        <p className="eyebrow">Your badge</p>
        <p className="mt-2 text-sm capitalize text-white/85">
          <span className="font-bold text-jva-text">{me.role}</span>
          {me.organization ? ` · ${me.organization}` : ""}
          {me.startupName ? ` · pitching with ${me.startupName}` : ""}
        </p>
        {me.intro && <p className="mt-1.5 text-sm italic text-white/80">“{me.intro}”</p>}
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Interests">
          {me.sectors.map((s) => (
            <li key={s} className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-xs text-white/70">
              {s}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Today</h2>
        <ul className="mt-1 divide-y divide-white/[0.07]">
          <StatusRow
            href="/guess"
            label="Deal Screening"
            status={state?.guessing_open ? "Open" : state?.quiz_revealed ? "Revealed" : "Closed"}
            live={!!state?.guessing_open}
          />
          <StatusRow href="/pitch" label="Pitch Meeting" status={pitching?.name ?? "—"} live={!!pitching} />
          <StatusRow
            href="/guess"
            label="Recall rounds"
            status={recall ? `${recall.name}: open` : roundsDone > 0 ? `${roundsDone}/${STARTUPS.length} done` : "Later"}
            live={!!recall}
          />
          <StatusRow
            href="/invest"
            label="Term Sheet"
            status={state?.investing_open ? "Open" : state?.investing_revealed ? "Revealed" : "Closed"}
            live={!!state?.investing_open}
          />
          <StatusRow href="/results" label="Exit Day" status={state?.quiz_revealed || state?.investing_revealed ? "Available" : "Later"} />
        </ul>
      </Card>

      <MyQrCard name={me.name} />

      <MeetYourMatch />

      <Card>
        <h2 className="text-lg font-bold">Internship pick for you</h2>
        {me.internship ? (
          <div className="mt-3 rounded-2xl border border-jva-hi/30 bg-gradient-to-br from-jva/20 to-transparent p-3.5">
            <p className="font-bold">
              {me.internship.role} <span className="text-jva-text">·</span> {me.internship.company}
            </p>
            <p className={`mt-1 text-sm ${mutedClass}`}>{me.internship.description}</p>
            {me.internship.booth && <p className="mt-1 text-sm font-medium text-jva-text">{me.internship.booth}</p>}
          </div>
        ) : (
          <p className={`mt-2 text-sm ${mutedClass}`}>No close match for your sectors. Browse the full board below.</p>
        )}
        <Link href="/internships" className="btn-ghost mt-3 flex w-full items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium">
          <span>🎯 What kind of intern are you? Take the 1-min quiz</span>
          <span aria-hidden="true" className="text-white/50">›</span>
        </Link>
        <details className="mt-3">
          <summary className={`cursor-pointer text-sm ${linkClass}`}>All internships ({INTERNSHIPS.length})</summary>
          <ul className="mt-3 space-y-2 text-sm text-white/75">
            {INTERNSHIPS.map((i) => (
              <li key={i.id}>
                <span className="font-medium text-white">{i.company}</span> — {i.role}
                {i.booth && <span className={mutedClass}> · booth</span>}
              </li>
            ))}
          </ul>
        </details>
      </Card>

      <p className="mt-5 text-center text-sm">
        <Link href="/timeline" className={linkClass}>Timeline</Link>
        <span className="mx-3 text-jva">·</span>
        <Link href="/team" className={linkClass}>Organizing team</Link>
      </p>
    </Screen>
  );
}
