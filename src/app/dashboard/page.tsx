"use client";

import Link from "next/link";

import { getMe } from "@/actions/attendee";
import { MeetYourMatch } from "@/components/MeetYourMatch";
import { MyQrCode } from "@/components/MyQrCode";
import { Card, linkClass, Loading, mutedClass, Notice, Page } from "@/components/ui";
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

export default function DashboardPage() {
  const { result } = useAttendeeQuery(getMe);
  const { state } = useEventState();

  if (!result) return <Page title="Your Expo"><Loading /></Page>;
  if (!result.ok) return <Page title="Your Expo"><Notice tone="error">{result.message}</Notice></Page>;
  const me = result.data;
  const pitching = STARTUPS.find((s) => s.id === state?.current_pitch);

  return (
    <Page title={`Hi, ${me.name}`}>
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

      <MyQrCode meetCode={me.meetCode} />

      <Card>
        <h2 className="text-lg font-bold">Today</h2>
        <ul className="mt-1 divide-y divide-white/[0.07]">
          <StatusRow
            href="/guess"
            label="Quiz: what do they do?"
            status={state?.guessing_open ? "Open" : state?.quiz_revealed ? "Revealed" : "Closed"}
            live={!!state?.guessing_open}
          />
          <StatusRow href="/pitch" label="Now pitching" status={pitching?.name ?? "—"} live={!!pitching} />
          <StatusRow
            href="/invest"
            label="Invest ¥1,000,000"
            status={state?.investing_open ? "Open" : state?.investing_revealed ? "Revealed" : "Closed"}
            live={!!state?.investing_open}
          />
          <StatusRow href="/results" label="Results" status={state?.quiz_revealed || state?.investing_revealed ? "Available" : "Later"} />
          <StatusRow href="/group" label="Networking group" status={state?.groups_revealed ? "Revealed" : "Later"} />
        </ul>
      </Card>

      <MeetYourMatch />

      <Card>
        <h2 className="text-lg font-bold">Internship pick for you</h2>
        {me.internship ? (
          <div className="mt-3 rounded-2xl border border-jva-hi/30 bg-gradient-to-br from-jva/20 to-transparent p-3.5">
            <p className="font-bold">
              {me.internship.role} <span className="text-jva-text">·</span> {me.internship.company}
            </p>
            <p className={`mt-1 text-sm ${mutedClass}`}>{me.internship.description}</p>
          </div>
        ) : (
          <p className={`mt-2 text-sm ${mutedClass}`}>No close match for your sectors. Browse the full board below.</p>
        )}
        <details className="mt-3">
          <summary className={`cursor-pointer text-sm ${linkClass}`}>All internships ({INTERNSHIPS.length})</summary>
          <ul className="mt-3 space-y-2 text-sm text-white/75">
            {INTERNSHIPS.map((i) => (
              <li key={i.id}>
                <span className="font-medium text-white">{i.company}</span> — {i.role}
              </li>
            ))}
          </ul>
        </details>
      </Card>

      <p className="mt-6 text-center text-sm">
        <Link href="/timeline" className={linkClass}>Timeline</Link>
        <span className="mx-3 text-jva">·</span>
        <Link href="/team" className={linkClass}>Organizing team</Link>
      </p>
    </Page>
  );
}
