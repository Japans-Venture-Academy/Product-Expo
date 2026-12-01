"use client";

import { useState } from "react";

import { getMatches, setShowInMatches, type MatchView } from "@/actions/attendee";
import { Card, faintClass, linkClass, Loading, mutedClass, Notice } from "@/components/ui";
import { goalLabel } from "@/content/goals";
import { useAttendeeQuery } from "@/lib/identity";
import { instagramUrl } from "@/lib/validation";

// "Meet your match" on the home page: people who chose to be listed, most in
// common with you first. Anyone can browse; switching yourself on is opt-in.

const FIRST_PAGE = 5;

function MatchCard({ match }: { match: MatchView }) {
  return (
    <li className="py-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-bold">{match.name}</p>
        {match.sharedSectors.length > 0 && (
          <span className="shrink-0 rounded-full border border-jva-hi/40 bg-jva/15 px-2 py-0.5 text-[11px] font-medium text-jva-text">
            {match.sharedSectors.length} in common
          </span>
        )}
      </div>
      <p className={`text-sm ${mutedClass}`}>
        <span className="capitalize">{match.role}</span>
        {match.organization ? ` · ${match.organization}` : ""}
      </p>
      {match.intro && <p className="mt-1.5 text-sm italic leading-snug text-white/85">“{match.intro}”</p>}
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={`${match.name}'s interests`}>
        {match.sectors.map((s) => {
          const shared = match.sharedSectors.includes(s);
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
      {match.lookingFor.length > 0 && (
        <p className={`mt-1.5 text-xs ${faintClass}`}>Here to: {match.lookingFor.map(goalLabel).join(", ").toLowerCase()}</p>
      )}
      {(match.instagram || match.linkedin) && (
        <p className="mt-2 flex gap-4 text-sm">
          {/* Links are built from validated values only (R3/D15). */}
          {match.linkedin && (
            <a href={match.linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>
              LinkedIn
            </a>
          )}
          {match.instagram && (
            <a href={instagramUrl(match.instagram)} target="_blank" rel="noopener noreferrer" className={linkClass}>
              Instagram
            </a>
          )}
        </p>
      )}
    </li>
  );
}

export function MeetYourMatch() {
  const { token, result, reload } = useAttendeeQuery(getMatches);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  async function toggleVisible(next: boolean) {
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const r = await setShowInMatches(token, next);
      if (r.ok) reload();
      else setError(r.message);
    } catch {
      setError("Couldn't reach the server. Please try again.");
    }
    setSaving(false);
  }

  if (!result) {
    return (
      <Card>
        <h2 className="text-lg font-bold">Meet your match</h2>
        <div className="mt-3">
          <Loading />
        </div>
      </Card>
    );
  }
  if (!result.ok) {
    return (
      <Card>
        <h2 className="text-lg font-bold">Meet your match</h2>
        <div className="mt-3">
          <Notice tone="error">{result.message}</Notice>
        </div>
      </Card>
    );
  }

  const { visible, matches } = result.data;
  const shown = showAll ? matches : matches.slice(0, FIRST_PAGE);

  return (
    <Card>
      <label className="flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="block text-lg font-bold">Meet your match</span>
          <span id="match-visibility" className={`mt-0.5 block text-sm ${mutedClass}`}>
            {visible ? "You're listed here for everyone. Your email stays private." : "You're hidden. Switch on so people who share your interests can find you."}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="peer sr-only"
          checked={visible}
          disabled={saving}
          onChange={(e) => void toggleVisible(e.target.checked)}
          aria-label="Show me in Meet your match"
          aria-describedby="match-visibility"
        />
        <span
          aria-hidden="true"
          className={`relative mt-1 h-7 w-12 shrink-0 rounded-full border transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-jva-hi peer-disabled:opacity-50 ${
            visible ? "border-transparent bg-gradient-to-r from-orange to-jva" : "border-white/20 bg-white/10"
          }`}
        >
          <span className={`absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow transition-transform ${visible ? "translate-x-[22px]" : "translate-x-0.5"}`} />
        </span>
      </label>

      {error && (
        <div className="mt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {matches.length === 0 ? (
        <p className={`mt-3 text-sm ${mutedClass}`}>Nobody else is listed yet. Check back once more people arrive.</p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-white/[0.07]" aria-label="Matches">
            {shown.map((m, i) => (
              <MatchCard key={i} match={m} />
            ))}
          </ul>
          {matches.length > FIRST_PAGE && (
            <button type="button" className={`mt-1 text-sm ${linkClass}`} onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show fewer" : `Show all ${matches.length} people`}
            </button>
          )}
        </>
      )}
    </Card>
  );
}
