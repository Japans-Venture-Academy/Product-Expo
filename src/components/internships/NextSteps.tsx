import type { ReactNode } from "react";

import { INTERNSHIPS } from "@/content/internships";
import { INTERNSHIP_BOARD_URL, type Archetype } from "@/content/interntype";

import { Digits } from "./General";
import { Icon, Rocket, Trophy, TypeIcon } from "./sprites";

// The iPad's side pages (Tablet.tsx): left of your card "Find your internship"
// (a little stage map and the link to the JVA Internship Board), right of it
// "You're in good company" (famous people of your type, with you as the next
// entry; no ranks, nobody is placed above anyone). Styles: ib-pad-, ib-map,
// ib-score in globals.css.

export function BoardLink({ className, children }: { className: string; children: ReactNode }) {
  return (
    <a href={INTERNSHIP_BOARD_URL} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

function initials(name: string) {
  return name
    .split(" ")
    .filter((w) => /^[A-Z]/.test(w))
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
}

const booths = INTERNSHIPS.filter((i) => i.booth);
const boothNames = new Intl.ListFormat("en", { style: "long", type: "conjunction" }).format(booths.map((i) => i.company));

export function BoardPage() {
  return (
    <>
      <p className="ib-c-clear">Stage 1 clear!</p>
      {/* the stage map: the quiz done, the board next, your internship at the end */}
      <ol className="ib-map" aria-hidden="true">
        <li className="done">
          <span>
            <Icon name="tick" />
          </span>
          Quiz
        </li>
        <li className="now">
          <Rocket className="ib-map-rocket" />
          <span>
            <Icon name="play" />
          </span>
          Board
        </li>
        <li>
          <span>?</span>
          Intern
        </li>
      </ol>
      <h2 className="ib-c-title">Find your internship here!</h2>
      <p className="ib-c-text">Open internships at startups in Japan, all in one place. Your type is a good place to start looking.</p>
      <BoardLink className="ib-c-start">
        <Icon name="play" className="ib-c-cursor" />
        Browse internships
        <Icon name="out" />
      </BoardLink>
      <p className="ib-c-fine">jvainternshipboard.com · opens in a new tab</p>
      {booths.length > 0 && (
        <p className="ib-c-bonus">
          <b>Bonus</b> <Digits text={`${boothNames} are hiring. ${booths[0].booth}.`} />
        </p>
      )}
    </>
  );
}

export function CompanyPage({ type }: { type: Archetype }) {
  return (
    <>
      <Trophy className="ib-trophy" />
      <p className="ib-c-kicker">Hall of fame</p>
      <h2 className="ib-c-title">You&apos;re in good company</h2>
      <p className="ib-c-text">{type.name}, like you.</p>
      <ul className="ib-score">
        {type.company.map((p) => (
          <li key={p.name}>
            <span className="ib-score-ini">{initials(p.name)}</span>
            <div>
              <p className="ib-score-name">{p.name}</p>
              <p className="ib-score-why">
                <Digits text={p.why} />
              </p>
            </div>
          </li>
        ))}
        <li className="ib-score-you">
          <span className="ib-score-ini">
            <TypeIcon id={type.id} scale={2} />
          </span>
          <div>
            <p className="ib-score-name">You</p>
            <p className="ib-score-why">Press start. Your name goes here next.</p>
          </div>
        </li>
      </ul>
    </>
  );
}
