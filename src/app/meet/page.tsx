"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback } from "react";

import { getMeetProfile, type MeetProfile } from "@/actions/attendee";
import { buttonClass, Card, faintClass, linkClass, Loading, mutedClass, Notice, Page, secondaryButtonClass } from "@/components/ui";
import { meetPath } from "@/components/MyQrCode";
import { goalLabel } from "@/content/goals";
import { useAttendeeQuery, useStoredToken } from "@/lib/identity";
import { instagramUrl } from "@/lib/validation";

// Opened by scanning another attendee's QR code (src/components/MyQrCode.tsx).
// Shows their public profile, what you have in common, and questions to ask
// them. You have to be registered: the server checks your device token.

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

function Profile({ p }: { p: MeetProfile }) {
  const ask = firstName(p.name);
  const hasLinks = p.linkedin || p.instagram;

  return (
    <Page title={p.name} eyebrow="Nice to meet you">
      {p.isMe && (
        <div className="mb-4">
          <Notice>This is your own QR code. Show it to people so they can scan it.</Notice>
        </div>
      )}

      <Card>
        <p className="text-sm text-white/85">
          <span className="font-bold capitalize text-jva-text">{p.role}</span>
          {p.organization ? ` · ${p.organization}` : ""}
          {p.startupName ? ` · pitching with ${p.startupName}` : ""}
        </p>
        {p.intro && <p className="mt-1.5 text-sm italic leading-snug text-white/85">“{p.intro}”</p>}
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`${p.name}'s interests`}>
          {p.sectors.map((s) => {
            const shared = p.sharedSectors.includes(s);
            return (
              <li
                key={s}
                className={`rounded-full border px-2.5 py-0.5 text-xs ${shared ? "border-jva-hi/50 bg-jva/20 text-white" : "border-white/12 bg-white/[0.04] text-white/60"}`}
              >
                {shared && <span className="sr-only">Shared: </span>}
                {s}
              </li>
            );
          })}
        </ul>
        {p.lookingFor.length > 0 && (
          <p className={`mt-2 text-xs ${faintClass}`}>Here to: {p.lookingFor.map(goalLabel).join(", ").toLowerCase()}</p>
        )}

        {(p.sharedSectors.length > 0 || p.sharedGoals.length > 0) && (
          <div className="mt-3 rounded-2xl border border-jva-hi/30 bg-gradient-to-br from-jva/20 to-transparent p-3.5 text-sm">
            <p className="font-bold">You have this in common</p>
            {p.sharedSectors.length > 0 && <p className="mt-1 text-white/80">You both like {p.sharedSectors.join(", ")}.</p>}
            {p.sharedGoals.length > 0 && (
              <p className="mt-1 text-white/80">You&apos;re both here to {p.sharedGoals.map(goalLabel).join(", ").toLowerCase()}.</p>
            )}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Ask {ask}</h2>
        <ol className="mt-3 space-y-2.5 text-sm text-white/85" aria-label={`Questions for ${p.name}`}>
          {p.questions.map((q, i) => (
            <li key={q} className="flex gap-2.5">
              <span aria-hidden="true" className="w-4 shrink-0 font-bold text-jva-text">
                {i + 1}
              </span>
              {q}
            </li>
          ))}
        </ol>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Stay connected</h2>
        {hasLinks ? (
          <p className="mt-3 flex flex-wrap gap-2.5">
            {/* Links are built from validated values only (R3/D15). */}
            {p.linkedin && (
              <a href={p.linkedin} target="_blank" rel="noopener noreferrer" className={secondaryButtonClass}>
                LinkedIn
              </a>
            )}
            {p.instagram && (
              <a href={instagramUrl(p.instagram)} target="_blank" rel="noopener noreferrer" className={secondaryButtonClass}>
                Instagram @{p.instagram}
              </a>
            )}
          </p>
        ) : (
          <p className={`mt-2 text-sm ${mutedClass}`}>{ask} didn&apos;t share any links. Swap contacts in person!</p>
        )}
      </Card>

      <p className="mt-6 text-center text-sm">
        <Link href="/group" className={linkClass}>Your group</Link>
        <span className="mx-3 text-jva">·</span>
        <Link href="/dashboard" className={linkClass}>Home</Link>
      </p>
    </Page>
  );
}

function RegisteredView({ code }: { code: string }) {
  const load = useCallback((token: string) => getMeetProfile(token, code), [code]);
  const { result } = useAttendeeQuery(load);

  if (!result) return <Page title="Loading…"><Loading /></Page>;
  if (!result.ok) {
    return (
      <Page title="Hmm">
        <Notice tone="error">{result.message}</Notice>
      </Page>
    );
  }
  return <Profile p={result.data} />;
}

function MeetView() {
  const code = useSearchParams().get("code") ?? "";
  const token = useStoredToken();

  if (token === undefined) return <Page title="Loading…"><Loading /></Page>;
  if (token === null) {
    // Not registered on this phone yet: sign up first, then come back here.
    return (
      <Page title="Join to connect" subtitle="Someone shared their profile with you. Join the Expo first to see who it is and what to ask them.">
        <Link href={`/register?next=${encodeURIComponent(meetPath(code))}`} className={buttonClass}>
          Join the Expo
        </Link>
      </Page>
    );
  }
  return <RegisteredView code={code} />;
}

export default function MeetPage() {
  // useSearchParams needs a Suspense boundary so the rest can be prerendered.
  return (
    <Suspense>
      <MeetView />
    </Suspense>
  );
}
