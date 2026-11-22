"use client";

import Link from "next/link";

import { getMe } from "@/actions/attendee";
import { Card, Loading, Notice, Page } from "@/components/ui";
import { INTERNSHIPS } from "@/content/internships";
import { STARTUPS } from "@/content/startups";
import { useAttendeeQuery } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

function StatusRow({ href, label, status }: { href: string; label: string; status: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center justify-between py-3">
        <span className="font-medium">{label}</span>
        <span className="text-sm text-gray-500">{status} ›</span>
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
        <p className="text-sm capitalize text-gray-600">
          {me.role}
          {me.organization ? ` · ${me.organization}` : ""}
          {me.startupName ? ` · pitching with ${me.startupName}` : ""}
        </p>
        <p className="mt-1 text-sm text-gray-600">Interests: {me.sectors.join(", ")}</p>
      </Card>

      <Card>
        <h2 className="font-semibold">Today</h2>
        <ul className="mt-1 divide-y divide-gray-100">
          <StatusRow href="/guess" label="Quiz: what do they do?" status={state?.guessing_open ? "Open" : state?.quiz_revealed ? "Revealed" : "Closed"} />
          <StatusRow href="/pitch" label="Now pitching" status={pitching?.name ?? "—"} />
          <StatusRow href="/invest" label="Invest ¥1,000,000" status={state?.investing_open ? "Open" : state?.investing_revealed ? "Revealed" : "Closed"} />
          <StatusRow href="/results" label="Results" status={state?.quiz_revealed || state?.investing_revealed ? "Available" : "Later"} />
          <StatusRow href="/group" label="Networking group" status={state?.groups_revealed ? "Revealed" : "Later"} />
        </ul>
      </Card>

      <Card>
        <h2 className="font-semibold">Internship pick for you</h2>
        {me.internship ? (
          <div className="mt-2 rounded-xl bg-indigo-50 p-3">
            <p className="font-medium">
              {me.internship.role} · {me.internship.company}
            </p>
            <p className="mt-1 text-sm text-gray-700">{me.internship.description}</p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-gray-600">No close match for your sectors. Browse the full board below.</p>
        )}
        <details className="mt-3">
          <summary className="cursor-pointer text-sm text-indigo-600">All internships ({INTERNSHIPS.length})</summary>
          <ul className="mt-2 space-y-2 text-sm">
            {INTERNSHIPS.map((i) => (
              <li key={i.id}>
                <span className="font-medium">{i.company}</span> — {i.role}
              </li>
            ))}
          </ul>
        </details>
      </Card>

      <p className="text-center text-sm">
        <Link href="/timeline" className="text-indigo-600">Timeline</Link>
        <span className="mx-2 text-gray-400">·</span>
        <Link href="/team" className="text-indigo-600">Organizing team</Link>
      </p>
    </Page>
  );
}
