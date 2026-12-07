"use client";

import Link from "next/link";

import { getMe } from "@/actions/attendee";
import { Card, Hero, Loading, Notice, Page, Pill, secondaryButtonClass, sectionTitleClass, type PillTone } from "@/components/ui";
import { INTERNSHIPS } from "@/content/internships";
import { STARTUPS } from "@/content/startups";
import { useAttendeeQuery } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

function StatusRow({ href, label, status, tone }: { href: string; label: string; status: string; tone: PillTone }) {
  return (
    <li>
      <Link href={href} className="flex items-center justify-between gap-3 py-3.5">
        <span className="font-medium text-fg/85">{label}</span>
        <Pill tone={tone}>{status}</Pill>
      </Link>
    </li>
  );
}

// "Open" = act now (red), "Revealed"/"Available" = done, anything else = later.
function phase(open: boolean | undefined, revealed: boolean | undefined, doneLabel = "Revealed"): { status: string; tone: PillTone } {
  if (open) return { status: "Open", tone: "open" };
  if (revealed) return { status: doneLabel, tone: "done" };
  return { status: "Closed", tone: "later" };
}

export default function DashboardPage() {
  const { result } = useAttendeeQuery(getMe);
  const { state } = useEventState();

  if (!result) return <Page title="Your Expo"><Loading /></Page>;
  if (!result.ok) return <Page title="Your Expo"><Notice tone="error">{result.message}</Notice></Page>;
  const me = result.data;
  const pitching = STARTUPS.find((s) => s.id === state?.current_pitch);
  const recall = STARTUPS.find((s) => s.id === state?.recall_round);
  const roundsDone = state?.recall_closed.length ?? 0;
  const anyResults = state?.quiz_revealed || state?.investing_revealed;

  return (
    <Page title={`Hi, ${me.name}`} header={<Hero />}>
      <div className="-mt-4 mb-6 text-center">
        <p className="text-sm capitalize text-muted">
          {me.role}
          {me.organization ? ` · ${me.organization}` : ""}
          {me.startupName ? ` · pitching with ${me.startupName}` : ""}
        </p>
        <ul className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label="Interests">
          {me.sectors.map((sector) => (
            <li key={sector} className="rounded-lg border border-white/12 bg-raised px-3 py-1.5 text-[13px] font-medium text-fg/85">
              {sector}
            </li>
          ))}
        </ul>
      </div>

      <Card>
        <h2 className={sectionTitleClass}>Today</h2>
        <ul className="-mt-1 divide-y divide-line">
          <StatusRow href="/guess" label="Deal Screening" {...phase(state?.guessing_open, state?.quiz_revealed)} />
          <StatusRow href="/pitch" label="Pitch Meeting" status={pitching?.name ?? "—"} tone={pitching ? "live" : "later"} />
          <StatusRow
            href="/guess"
            label="Recall rounds"
            status={recall ? `${recall.name}: open` : roundsDone > 0 ? `${roundsDone}/${STARTUPS.length} done` : "Later"}
            tone={recall ? "open" : roundsDone > 0 ? "done" : "later"}
          />
          <StatusRow href="/invest" label="Term Sheet" {...phase(state?.investing_open, state?.investing_revealed)} />
          <StatusRow href="/results" label="Exit Day" status={anyResults ? "Available" : "Later"} tone={anyResults ? "done" : "later"} />
        </ul>
      </Card>

      <Card>
        <h2 className={sectionTitleClass}>Internship pick for you</h2>
        {me.internship ? (
          <div className="border-l-2 border-brand-hot bg-linear-to-r from-brand/12 to-transparent to-70% py-3 pl-4">
            <p className="text-[17px] font-bold">
              {me.internship.role} · {me.internship.company}
            </p>
            <p className="mt-1 text-sm text-muted">{me.internship.description}</p>
            {me.internship.booth && <p className="mt-1 text-sm font-medium text-brand-text">{me.internship.booth}</p>}
          </div>
        ) : (
          <p className="text-sm text-muted">No close match for your sectors. Browse the full board below.</p>
        )}
        <details className="mt-3">
          <summary className="cursor-pointer text-sm text-brand-text underline underline-offset-3">All internships ({INTERNSHIPS.length})</summary>
          <ul className="mt-2 space-y-2 text-sm">
            {INTERNSHIPS.map((i) => (
              <li key={i.id}>
                <span className="font-medium">{i.company}</span> — {i.role}
                {i.booth && <span className="text-muted"> · booth</span>}
              </li>
            ))}
          </ul>
        </details>
      </Card>

      <p className="flex justify-center gap-3">
        <Link href="/timeline" className={secondaryButtonClass}>Timeline</Link>
        <Link href="/team" className={secondaryButtonClass}>Organizing team</Link>
      </p>
    </Page>
  );
}
