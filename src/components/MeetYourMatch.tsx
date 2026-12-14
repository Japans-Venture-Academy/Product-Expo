"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";

import { getMatches, setShowInMatches, type MatchView } from "@/actions/attendee";
import { Loading, Notice } from "@/components/ui";
import { goalLabel } from "@/content/goals";
import { ROLES, type Role } from "@/content/starters";
import { useAttendeeQuery } from "@/lib/identity";
import { instagramUrl } from "@/lib/validation";

// "Meet your match", the dashboard's Crew tab: a wall of astronauts, one for
// everyone who chose to be listed, most in common with you first (a lit
// square per thing you share). Tap one and their card opens under their row.
// See and be seen: it is opt-in, and while you are hidden the server sends only
// how many people are listed. Styled for the cockpit screen (ck-crew classes).

const COLUMNS = 3;
const FIRST_PAGE = 12;
const MAX_PIPS = 8; // what fits on the narrowest astronaut

// The visor's colour says the role, here and on the filter buttons.
const VISOR: Record<Role, string> = { founder: "#ff7a92", student: "#7de6ff", investor: "#7ee08a" };
const PLURAL: Record<Role, string> = { founder: "Founders", student: "Students", investor: "Investors" };

const shared = (m: MatchView) => m.sharedSectors.length + m.sharedGoals.length;

// A helmet, 12 x 12 pixels. Three kinds (plain, antenna, striped), picked from
// the name so a person always looks the same.
// No role: an unlit one, for the wall you can't see yet.
function Helmet({ name = "", role }: { name?: string; role?: Role }) {
  const kind = [...name].reduce((sum, c) => sum + (c.codePointAt(0) ?? 0), 0) % 3;
  const visor = role ? VISOR[role] : "#24485a";
  return (
    <svg className="ck-crew-face" viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M3 1h6v1H3zM2 2h8v7H2zM1 3h1v5H1zM10 3h1v5h-1zM3 9h6v1H3zM2 10h8v2H2z" fill="#e8eef6" />
      <path d="M9 2h1v7H9zM10 4h1v4h-1zM8 9h1v1H8zM9 10h1v2H9z" fill="#b6bad6" />
      <path d="M2 4h8v4H2z" fill="#10202c" />
      <path d="M3 4h6v3H3z" fill={visor} />
      {role && <path d="M4 5h2v1H4z" fill="#ffffff" />}
      <path d="M5 10h2v1H5z" fill={visor} />
      {kind === 1 && <path d="M10 0h1v1h-1zM10 1h1v2h-1z" fill="#e91d1d" />}
      {kind === 2 && <path d="M5 1h2v3H5z" fill="#e91d1d" />}
    </svg>
  );
}

function CrewCard({ match, id, column }: { match: MatchView; id: string; column: number }) {
  const common = shared(match);
  const ref = useRef<HTMLLIElement>(null);
  // Opened near the bottom of the screen: bring the whole card into view.
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, []);
  return (
    <li ref={ref} id={id} className="ck-crew-open" style={{ "--col": column } as CSSProperties}>
      <p className="ck-crew-title">
        {match.name}
        {common > 0 && <span className="ck-tag">{common} in common</span>}
      </p>
      <p className="ck-crew-who">
        <span className="capitalize">{match.role}</span>
        {match.organization ? ` · ${match.organization}` : ""}
      </p>
      {match.intro && <p className="ck-intro">“{match.intro}”</p>}
      <ul className="ck-crew-tags" aria-label={`${match.name}'s interests and goals`}>
        {[
          ...match.sectors.map((s) => ({ label: s, both: match.sharedSectors.includes(s) })),
          ...match.lookingFor.map((g) => ({ label: goalLabel(g), both: match.sharedGoals.includes(g) })),
        ].map(({ label, both }) => (
          <li key={label} className={both ? "is-shared" : undefined}>
            {both && <span className="sr-only">Shared: </span>}
            {label}
          </li>
        ))}
      </ul>
      {(match.instagram || match.linkedin) && (
        <p className="ck-crew-links">
          {/* Links are built from validated values only (R3/D15). */}
          {match.linkedin && (
            <a href={match.linkedin} target="_blank" rel="noopener noreferrer" className="ck-btn">
              LinkedIn
            </a>
          )}
          {match.instagram && (
            <a href={instagramUrl(match.instagram)} target="_blank" rel="noopener noreferrer" className="ck-btn">
              Instagram
            </a>
          )}
        </p>
      )}
    </li>
  );
}

function CrewWall({ matches }: { matches: MatchView[] }) {
  const [role, setRole] = useState<Role | null>(null);
  const [tapped, setOpen] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  const roles = ROLES.filter((r) => matches.some((m) => m.role === r));
  const crew = role ? matches.filter((m) => m.role === role) : matches;
  const shown = showAll ? crew : crew.slice(0, FIRST_PAGE);
  // "Show fewer" (or a reload) can take the open astronaut off the wall.
  const open = tapped !== null && tapped < shown.length ? tapped : null;
  // The open card goes in after the last astronaut of their row.
  const cardAfter = open === null ? -1 : Math.min(Math.floor(open / COLUMNS) * COLUMNS + COLUMNS, shown.length) - 1;

  function pick(next: Role | null) {
    setRole(next);
    setOpen(null);
    setShowAll(false);
  }

  return (
    <>
      {roles.length > 1 && (
        <div className="ck-crew-roles" role="group" aria-label="Show">
          <button type="button" className="ck-crew-role" aria-pressed={role === null} onClick={() => pick(null)}>
            <b>{matches.length}</b>
            All
          </button>
          {roles.map((r) => (
            <button
              key={r}
              type="button"
              className="ck-crew-role"
              style={{ "--v": VISOR[r] } as CSSProperties}
              aria-pressed={role === r}
              onClick={() => pick(r)}
            >
              <b>
                <i aria-hidden="true" />
                {matches.filter((m) => m.role === r).length}
              </b>
              {PLURAL[r]}
            </button>
          ))}
        </div>
      )}
      <p className="ck-crew-hint">
        Tap an astronaut to meet them. <i aria-hidden="true" /> = something you share
      </p>
      <ul className="ck-crew" aria-label="Matches">
        {shown.map((m, i) => (
          <Fragment key={i}>
            <li>
              <button
                type="button"
                className="ck-crew-tile"
                aria-expanded={open === i}
                aria-controls={open === i ? "crew-card" : undefined}
                aria-label={`${m.name}, ${m.role}, ${shared(m)} in common`}
                onClick={() => setOpen(open === i ? null : i)}
              >
                <Helmet name={m.name} role={m.role} />
                <span className="ck-crew-name">{m.name}</span>
                <span className="ck-crew-pips">
                  {Array.from({ length: Math.min(shared(m), MAX_PIPS) }, (_, k) => (
                    <i key={k} />
                  ))}
                </span>
              </button>
            </li>
            {i === cardAfter && open !== null && (
              <CrewCard key={open} match={shown[open]} id="crew-card" column={open % COLUMNS} />
            )}
          </Fragment>
        ))}
      </ul>
      {crew.length > FIRST_PAGE && (
        <button type="button" className="ck-btn mt-3 w-full" onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show fewer" : `Show all ${crew.length}`}
        </button>
      )}
    </>
  );
}

// You're hidden: unlit helmets, and what switching on does.
function HiddenWall({ listed, saving, onShow }: { listed: number; saving: boolean; onShow: () => void }) {
  return (
    <div className="ck-crew-off">
      <div className="ck-crew" aria-hidden="true">
        {Array.from({ length: COLUMNS }, (_, i) => (
          <div key={i} className="ck-crew-tile">
            <Helmet />
          </div>
        ))}
      </div>
      <p className="ck-crew-count">
        {listed === 0 ? "Nobody is on the wall yet" : listed === 1 ? "1 person is on the wall" : `${listed} people are on the wall`}
      </p>
      <p className="ck-text">
        {listed === 0 ? "Be the first. People who join will see your card, never your email." : "Show yourself to see them. They'll see your card too, never your email."}
      </p>
      <button type="button" className="ck-btn ck-btn-hot" disabled={saving} onClick={onShow}>
        {saving ? "Switching on…" : "Show me"}
      </button>
    </div>
  );
}

export function MeetYourMatch() {
  const { token, result, reload } = useAttendeeQuery(getMatches);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const { visible } = result.data;

  return (
    <section aria-labelledby="match-title">
      <h2 id="match-title" className="ck-sec">
        Meet your match
      </h2>
      <label className="ck-crew-me">
        <span id="match-visibility" className="ck-text">
          {visible ? "You're on the wall. Your email stays private." : "You're hidden."}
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

      {!result.data.visible ? (
        <HiddenWall listed={result.data.listed} saving={saving} onShow={() => void toggleVisible(true)} />
      ) : result.data.matches.length === 0 ? (
        <p className="ck-text mt-3">Nobody else is listed yet. Check back once more people arrive.</p>
      ) : (
        <CrewWall matches={result.data.matches} />
      )}
    </section>
  );
}
