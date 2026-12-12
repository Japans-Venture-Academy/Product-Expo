"use client";

import { useState } from "react";

import { getMatches, setShowInMatches, type MatchView } from "@/actions/attendee";
import { Loading, Notice } from "@/components/ui";
import { goalLabel } from "@/content/goals";
import { useAttendeeQuery } from "@/lib/identity";
import { instagramUrl } from "@/lib/validation";

// "Meet your match" on the badge page's Crew tab: people who chose to be
// listed, most in common with you first. Anyone can browse; switching
// yourself on is opt-in. Styled for the cockpit screen (ck-match classes).

const FIRST_PAGE = 5;

function MatchCard({ match }: { match: MatchView }) {
  return (
    <li className="ck-match">
      <div className="flex items-baseline justify-between gap-3">
        <p className="ck-match-name">{match.name}</p>
        {match.sharedSectors.length > 0 && <span className="ck-tag">{match.sharedSectors.length} in common</span>}
      </div>
      <p className="ck-match-who">
        <span className="capitalize">{match.role}</span>
        {match.organization ? ` · ${match.organization}` : ""}
      </p>
      {match.intro && <p className="ck-intro">“{match.intro}”</p>}
      <ul className="ck-match-tags" aria-label={`${match.name}'s interests`}>
        {match.sectors.map((s) => {
          const shared = match.sharedSectors.includes(s);
          return (
            <li key={s} className={shared ? "is-shared" : undefined}>
              {shared && <span className="sr-only">Shared: </span>}
              {s}
            </li>
          );
        })}
      </ul>
      {match.lookingFor.length > 0 && (
        <p className="ck-match-goals">Here to: {match.lookingFor.map(goalLabel).join(", ").toLowerCase()}</p>
      )}
      {(match.instagram || match.linkedin) && (
        <p className="mt-2 flex gap-4">
          {/* Links are built from validated values only (R3/D15). */}
          {match.linkedin && (
            <a href={match.linkedin} target="_blank" rel="noopener noreferrer" className="ck-link">
              LinkedIn
            </a>
          )}
          {match.instagram && (
            <a href={instagramUrl(match.instagram)} target="_blank" rel="noopener noreferrer" className="ck-link">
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

  if (!result || !result.ok) {
    return (
      <section>
        <h2 className="ck-sec">Meet your match</h2>
        {result ? <Notice tone="error">{result.message}</Notice> : <Loading />}
      </section>
    );
  }

  const { visible, matches } = result.data;
  const shown = showAll ? matches : matches.slice(0, FIRST_PAGE);

  return (
    <section aria-labelledby="match-title">
      <h2 id="match-title" className="ck-sec">
        Meet your match
      </h2>
      <label className="flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span id="match-visibility" className="ck-text block">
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
          className={`ck-switch peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[#7de6ff] peer-disabled:opacity-50 ${visible ? "is-on" : ""}`}
        >
          <span />
        </span>
      </label>

      {error && (
        <div className="mt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {matches.length === 0 ? (
        <p className="ck-text mt-3">Nobody else is listed yet. Check back once more people arrive.</p>
      ) : (
        <>
          <ul className="mt-2" aria-label="Matches">
            {shown.map((m, i) => (
              <MatchCard key={i} match={m} />
            ))}
          </ul>
          {matches.length > FIRST_PAGE && (
            <button type="button" className="ck-link mt-3" onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show fewer" : `Show all ${matches.length} people`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
