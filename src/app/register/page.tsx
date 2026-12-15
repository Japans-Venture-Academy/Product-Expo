"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode } from "react";

import { registerAttendee } from "@/actions/attendee";
import { SignaturePad } from "@/components/register/SignaturePad";
import { Arrow, Clip, Corner, Hand, Tick } from "@/components/register/sprites";
import { GOALS, type GoalId } from "@/content/goals";
import { SECTORS } from "@/content/sectors";
import { STARTUPS } from "@/content/startups";
import { saveToken, useStoredToken } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";
import { normalizeEmail, normalizeInstagram, normalizeLinkedIn } from "@/lib/validation";

// Sign-up in three short steps, so a phone screen only ever shows a few
// questions. The server re-checks everything (src/lib/validation.ts); the
// checks here only give instant feedback before moving on.

// In-app browsers (LINE, Instagram, Facebook) keep their own storage, so a
// profile made there is lost when the attendee switches to Safari or Chrome.
const IN_APP_BROWSER = /Line\/|Instagram|FBAN|FBAV/i;

function useIsInAppBrowser(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => IN_APP_BROWSER.test(navigator.userAgent),
    () => false,
  );
}

// Pitching teams are stored as founders (so they can't invest in their own
// startup); everyone else picks one of these.
const AUDIENCE_ROLES = ["student", "investor"] as const;
type AudienceRole = (typeof AUDIENCE_ROLES)[number];

// Fits on a name card and in one line of the badge; the server allows up to 60.
const NAME_MAX = 40;

const STEPS = [
  { title: "About you", hint: "" },
  { title: "Your interests", hint: "We use these to match you." },
  { title: "Stay connected", hint: "" },
] as const;

// Which step shows each field, so a server error can jump back to it.
const FIELD_STEP: Record<string, number> = {
  eventCode: 0,
  name: 0,
  role: 0,
  organization: 0,
  startupId: 0,
  sectors: 1,
  lookingFor: 1,
  email: 2,
  linkedin: 2,
  instagram: 2,
  intro: 2,
};

const INTRO_MAX = 100;

// How long the page flip takes; matches --rg-flip-time in globals.css.
const FLIP_MS = 1300;

// Room kept for the founder note under the startup dropdown, so picking a
// startup doesn't make the page longer.
const LONGEST_STARTUP = STARTUPS.reduce((a, b) => (b.name.length > a.name.length ? b : a)).name;

const optional = <small>(optional)</small>;

// The look of this page, in first person: you are the astronaut, holding a
// clipboard. Each step is a printed paper form under the metal clip, and your
// answers show up in blue pen. "Next page" makes a hand lift the sheet from
// the bottom and flip it up over the clip, where it stays folded. Styles are
// the rg- classes in globals.css; the pixel sprites are in
// src/components/register/sprites.tsx.

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="rg-error">
      {message}
    </p>
  );
}

function Tip({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" }) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rg-notice ${tone === "error" ? "rg-notice-error" : ""}`}>
      {children}
    </p>
  );
}

// A printed box that gets a pen tick when chosen.
function Box({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className="rg-box">
      {on && <Tick className="rg-tick" />}
    </span>
  );
}

function Chip({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className={`rg-chip ${checked ? "rg-on" : ""}`}>
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      <Box on={checked} />
      {children}
    </label>
  );
}

// A pixel-art dropdown (the phone's own picker can't be styled). Works like a
// <select> for screen readers and keyboards: arrows move, Enter/Space picks,
// Escape closes.
function PixelSelect({
  id,
  labelId,
  value,
  options,
  onChange,
}: {
  id: string;
  labelId: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const chosen = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  // Tapping anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function show() {
    setActive(chosen);
    setOpen(true);
  }
  function pick(index: number) {
    onChange(options[index].value);
    setOpen(false);
  }
  function onKeyDown(event: KeyboardEvent) {
    const last = options.length - 1;
    const moves: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: last };
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    if (event.key in moves) {
      event.preventDefault();
      setActive(Math.min(last, Math.max(0, moves[event.key])));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pick(active);
    } else if (event.key === "Escape" || event.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div className="rg-select" ref={wrapRef}>
      <button
        type="button"
        id={id}
        role="combobox"
        className="rg-input rg-select-btn"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-opt-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
      >
        <span>{options[chosen].label}</span>
        <Arrow className={open ? "rg-arrow-up" : undefined} />
      </button>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-labelledby={labelId} className="rg-list">
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === chosen}
              className={i === active ? "rg-active" : undefined}
              // Keep focus on the button so the keyboard keeps working.
              onPointerDown={(event) => event.preventDefault()}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(i)}
            >
              <span aria-hidden="true" className="rg-pick" />
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// A page turn in progress: which page is flipping, and which way
// ("up" = going forward, the sheet flips up over the clip; "down" = going
// back, the folded sheet comes back down).
type Flip = { from: number; dir: "up" | "down"; id: number };

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const stale = params.get("reason") === "stale";
  const token = useStoredToken();
  const inApp = useIsInAppBrowser();
  const { state } = useEventState();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [step, setStep] = useState(0);
  const [flip, setFlip] = useState<Flip | null>(null);
  // The QR on the name cards and the stage opens /register?code=XXXX (F2).
  const [eventCode, setEventCode] = useState(() => params.get("code") ?? "");
  const [name, setName] = useState("");
  const [role, setRole] = useState<AudienceRole | "">("");
  const [startupId, setStartupId] = useState("");
  const [organization, setOrganization] = useState("");
  const [sectors, setSectors] = useState<string[]>([]);
  const [lookingFor, setLookingFor] = useState<GoalId[]>([]);
  const [email, setEmail] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [instagram, setInstagram] = useState("");
  const [intro, setIntro] = useState("");
  const [showInMatches, setShowInMatches] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const pitching = STARTUPS.find((s) => s.id === startupId);

  // Already registered on this phone: go straight to the launch pad.
  useEffect(() => {
    if (token) router.replace("/launchpad");
  }, [token, router]);

  // The flip is pure decoration: it always ends after FLIP_MS, even if the
  // browser skipped the animation (hidden tab).
  useEffect(() => {
    if (!flip) return;
    const timer = setTimeout(() => setFlip(null), FLIP_MS);
    return () => clearTimeout(timer);
  }, [flip]);

  // Once the new page is down (after the flip), start at its top and move
  // screen-reader focus to its title.
  const firstRender = useRef(true);
  useEffect(() => {
    if (flip) return;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step, flip]);

  function turnTo(next: number) {
    // Quick double taps: while a sheet is still turning, the old page (and its
    // Back button) is on screen, so "back" could ask for a page before the first.
    if (next < 0 || next >= STEPS.length || next === step) return;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setFlip({ from: step, dir: next > step ? "up" : "down", id: Date.now() });
    setStep(next);
  }

  function toggle<T extends string>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  }

  function clearError(field: string) {
    setErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  // Instant checks for one step; the server repeats all of them.
  function checkStep(index: number): Record<string, string> {
    const found: Record<string, string> = {};
    if (index === 0) {
      if (eventCode.trim() === "") found.eventCode = "Enter the event code";
      if (name.trim() === "") found.name = "Enter your name";
      if (!pitching && !role) found.role = "Pick student or investor";
    }
    if (index === 1 && sectors.length === 0) found.sectors = "Pick at least one sector";
    if (index === 2) {
      const e = normalizeEmail(email);
      if (!e.ok) found.email = e.error;
      const li = normalizeLinkedIn(linkedin);
      if (!li.ok) found.linkedin = li.error;
      const ig = normalizeInstagram(instagram);
      if (!ig.ok) found.instagram = ig.error;
      if (intro.trim().length > INTRO_MAX) found.intro = `Keep it to ${INTRO_MAX} characters`;
    }
    return found;
  }

  async function submit() {
    setSubmitting(true);
    setMessage(null);
    try {
      const result = await registerAttendee({
        eventCode,
        name,
        role: pitching ? "founder" : role,
        startupId: pitching ? pitching.id : "",
        organization,
        sectors,
        lookingFor,
        email,
        linkedin,
        instagram,
        intro,
        showInMatches,
      });
      if (result.ok) {
        saveToken(result.data.deviceToken);
        router.replace("/launchpad");
        return;
      }
      const fieldErrors = result.fieldErrors ?? {};
      setErrors(fieldErrors);
      setMessage(result.message);
      // Go back to the first step that has a problem (no page flip: straight there).
      const steps = Object.keys(fieldErrors).map((f) => FIELD_STEP[f] ?? step);
      if (steps.length > 0) setStep(Math.min(...steps));
    } catch {
      setMessage("Couldn't reach the server. Please check your connection and try again.");
    }
    setSubmitting(false);
  }

  // Enter on a phone keyboard submits the form: treat it as "Next page" until the last step.
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = checkStep(step);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setMessage(null);
    if (step < STEPS.length - 1) turnTo(step + 1);
    else void submit();
  }

  const describedBy = (field: string, hint?: string) => [errors[field] ? `${field}-error` : "", hint ?? ""].filter(Boolean).join(" ") || undefined;

  // During a flip two pages are on screen: the page lying on the board
  // ("live": the one you can fill in) and the sheet that is turning.
  const lyingStep = flip?.dir === "down" ? flip.from : step;
  const turningStep = flip ? (flip.dir === "up" ? flip.from : step) : null;
  // Pages already flipped up over the clip (they hide it from page 2 on).
  // While page 1 turns, the fold fades in (or out, going back) just as the
  // turning sheet lands on it, so the clip is covered in one smooth move.
  const folded = flip ? Math.max(flip.from, step) : step;
  const foldFade = flip && Math.min(flip.from, step) === 0 ? (flip.dir === "up" ? "rg-fold-in" : "rg-fold-out") : "";
  const paperRef = useRef<HTMLDivElement>(null);

  // One page of the form. All three are stacked on the sheet (only the
  // current one shows), so every page is as tall as the tallest.
  function leaf(i: number, live: boolean, current: boolean) {
    const last = i === STEPS.length - 1;
    return (
      <div key={i} className={`rg-leaf ${current ? "" : "rg-away"}`} inert={!current} aria-hidden={current ? undefined : true}>
        <div className="rg-head">
          <h2 ref={live && current ? headingRef : undefined} tabIndex={live && current ? -1 : undefined}>
            {STEPS[i].title}
          </h2>
          <p>
            Page {i + 1} of {STEPS.length}
          </p>
        </div>
        {STEPS[i].hint && <p className="rg-hint rg-oneline" style={{ "--n": STEPS[i].hint.length } as CSSProperties}>{STEPS[i].hint}</p>}

        {i === 0 && (
          <div>
            <div className="rg-field">
              <label className="rg-label" htmlFor="event-code">
                Event code
              </label>
              <input
                id="event-code"
                className="rg-input rg-code"
                value={eventCode}
                onChange={(e) => {
                  setEventCode(e.target.value);
                  clearError("eventCode");
                }}
                maxLength={40}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="next"
                aria-invalid={!!errors.eventCode}
                aria-describedby={describedBy("eventCode", "event-code-hint")}
              />
              <p id="event-code-hint" className="rg-small">
                On your name card and on the screen.
              </p>
              <FieldError id="eventCode-error" message={errors.eventCode} />
            </div>

            <div className="rg-field">
              <label className="rg-label rg-label-row" htmlFor="name">
                Your name
                <span aria-hidden="true" className="tabular-nums">
                  {name.length}/{NAME_MAX}
                </span>
              </label>
              <input
                id="name"
                className="rg-input"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearError("name");
                }}
                maxLength={NAME_MAX}
                autoComplete="name"
                enterKeyHint="next"
                aria-invalid={!!errors.name}
                aria-describedby={describedBy("name")}
              />
              <FieldError id="name-error" message={errors.name} />
            </div>

            <fieldset className="rg-field" disabled={!!pitching} aria-describedby={describedBy("role")}>
              <legend className="rg-label">I am a…</legend>
              <div className="rg-roles" style={pitching ? { opacity: 0.4 } : undefined}>
                {AUDIENCE_ROLES.map((r) => (
                  <label key={r} className={`rg-opt ${role === r && !pitching ? "rg-on" : ""}`}>
                    <input
                      type="radio"
                      name={live ? "role" : undefined}
                      value={r}
                      className="sr-only"
                      checked={role === r}
                      onChange={() => {
                        setRole(r);
                        clearError("role");
                      }}
                    />
                    <Box on={role === r && !pitching} />
                    {r}
                  </label>
                ))}
              </div>
              <FieldError id="role-error" message={errors.role} />
            </fieldset>

            <div className="rg-field">
              <label className="rg-label" htmlFor="organization">
                School or company {optional}
              </label>
              <input
                id="organization"
                className="rg-input"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                maxLength={80}
                autoComplete="organization"
                placeholder="e.g. Keio University, Mercari"
                enterKeyHint="next"
              />
            </div>

            <div className="rg-pitch">
              <p className="rg-label">Pitching on stage today?</p>
              <label id="startup-label" className="rg-small rg-sublabel" htmlFor="startup">
                Which startup are you pitching with?
              </label>
              <PixelSelect
                id="startup"
                labelId="startup-label"
                value={startupId}
                options={[{ value: "", label: "I'm not pitching" }, ...STARTUPS.map((s) => ({ value: s.id, label: s.name }))]}
                onChange={(id) => {
                  setStartupId(id);
                  clearError("role");
                  clearError("startupId");
                }}
              />
              {/* Always takes its space (hidden until a startup is picked), so the page never changes length. */}
              <p className={`rg-small ${pitching ? "" : "rg-invisible"}`} aria-hidden={pitching ? undefined : true}>
                You&apos;ll be listed as a founder of {pitching?.name ?? LONGEST_STARTUP}. Founders can invest in every startup except their own.
              </p>
              <FieldError id="startupId-error" message={errors.startupId} />
            </div>
          </div>
        )}

        {i === 1 && (
          <div>
            <fieldset className="rg-field" aria-describedby={describedBy("sectors")}>
              <legend className="rg-label rg-label-big">Sectors you&apos;re interested in</legend>
              <p className="rg-small">Pick at least one{sectors.length > 0 ? ` · ${sectors.length} selected` : ""}</p>
              <div className="rg-chips">
                {SECTORS.map((sector) => (
                  <Chip
                    key={sector}
                    checked={sectors.includes(sector)}
                    onChange={() => {
                      setSectors((current) => toggle(current, sector));
                      clearError("sectors");
                    }}
                  >
                    {sector}
                  </Chip>
                ))}
              </div>
              <FieldError id="sectors-error" message={errors.sectors} />
            </fieldset>

            <div className="rg-divider" aria-hidden="true" />
            <fieldset className="rg-field" aria-describedby={describedBy("lookingFor")}>
              <legend className="rg-label rg-label-big">What are you here for? {optional}</legend>
              <p className="rg-small">Pick any. It helps the right people find you.</p>
              <div className="rg-chips">
                {GOALS.map((goal) => (
                  <Chip key={goal.id} checked={lookingFor.includes(goal.id)} onChange={() => setLookingFor((current) => toggle(current, goal.id))}>
                    {goal.label}
                  </Chip>
                ))}
              </div>
              <FieldError id="lookingFor-error" message={errors.lookingFor} />
            </fieldset>

            <label className={`rg-toggle ${showInMatches ? "rg-on" : ""}`}>
              <input
                type="checkbox"
                role="switch"
                className="sr-only"
                checked={showInMatches}
                onChange={(e) => setShowInMatches(e.target.checked)}
                aria-describedby="match-hint"
              />
              <Box on={showInMatches} />
              <span>
                <strong>Meet your match</strong>
                <span id="match-hint" className="rg-hint mt-1 block">
                  See people who share your interests, and let them see your profile. Your email stays private, and you can switch this off
                  any time.
                </span>
              </span>
            </label>
          </div>
        )}

        {i === 2 && (
          <div>
            <div className="rg-field">
              <label className="rg-label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                className="rg-input"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError("email");
                }}
                placeholder="you@example.com"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                aria-invalid={!!errors.email}
                aria-describedby={describedBy("email", "email-hint")}
              />
              <p id="email-hint" className="rg-small">
                Only the organizers see this.
              </p>
              <FieldError id="email-error" message={errors.email} />
            </div>

            <div className="rg-field">
              <label className="rg-label" htmlFor="linkedin">
                LinkedIn profile link {optional}
              </label>
              <input
                id="linkedin"
                type="url"
                inputMode="url"
                className="rg-input"
                value={linkedin}
                onChange={(e) => {
                  setLinkedin(e.target.value);
                  clearError("linkedin");
                }}
                placeholder="https://www.linkedin.com/in/…"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                aria-invalid={!!errors.linkedin}
                aria-describedby={describedBy("linkedin")}
              />
              <FieldError id="linkedin-error" message={errors.linkedin} />
            </div>

            <div className="rg-field">
              <label className="rg-label" htmlFor="instagram">
                Instagram handle {optional}
              </label>
              <input
                id="instagram"
                className="rg-input"
                value={instagram}
                onChange={(e) => {
                  setInstagram(e.target.value);
                  clearError("instagram");
                }}
                placeholder="@yourhandle"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                aria-invalid={!!errors.instagram}
                aria-describedby={describedBy("instagram")}
              />
              <FieldError id="instagram-error" message={errors.instagram} />
            </div>

            <div className="rg-field">
              <label className="rg-label" htmlFor="intro">
                One line about you {optional}
              </label>
              <input
                id="intro"
                className="rg-input"
                value={intro}
                onChange={(e) => {
                  setIntro(e.target.value);
                  clearError("intro");
                }}
                maxLength={INTRO_MAX}
                placeholder="e.g. CS student building a study app"
                enterKeyHint="done"
                aria-invalid={!!errors.intro}
                aria-describedby={describedBy("intro", "intro-count")}
              />
              <p id="intro-count" className="rg-small text-right tabular-nums">
                {intro.length}/{INTRO_MAX}
              </p>
              <FieldError id="intro-error" message={errors.intro} />
            </div>

            <div className="rg-field">
              <SignaturePad />
            </div>

            {/* Fine print (2026-12-15): how long what they share here is kept. */}
            <p className="rg-small rg-fine" data-testid="data-disclaimer">
              Except your socials, everything here is only for tonight&apos;s content and is kept for this event only.
            </p>
          </div>
        )}

        {live && current && message && <Tip tone="error">{message}</Tip>}

        {/* Bottom corners of the page: Back on the left, the flashing Next page on the right. */}
        <div className="rg-corners">
          {i > 0 && (
            <button
              type="button"
              className="rg-corner rg-turn-back"
              onClick={() => {
                setErrors({});
                setMessage(null);
                turnTo(step - 1);
              }}
              disabled={submitting}
            >
              <Corner className="rg-tri" color="#6b6575" />
              <span>Back</span>
            </button>
          )}
          <button type={live && current ? "submit" : "button"} className="rg-corner rg-turn-next" disabled={submitting}>
            <span>{!last ? "Next page" : submitting ? "Joining…" : "Join the Fund"}</span>
            <Corner className="rg-tri" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="rg-page">
      {/* The site's fonts (Gochi Hand is the pen); React moves these into <head>. */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Gochi+Hand&family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Space+Grotesk:wght@400..700&family=Space+Mono:wght@400;700&display=swap"
        precedence="default"
      />

      <div className="rg-wrap">
        <header>
          <div className="rg-top">
            {/* Plain <img>: one small static logo doesn't need next/image's loader. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/jva-logo-white.png" alt="JVA" width={34} height={28} className="logo-glow h-7 w-auto" />
            <span>
              Product Expo <b>·</b> 8th cohort
            </span>
          </div>
          <h1 className="rg-title title-dot">Join the Fund</h1>
          {step === 0 && (
            <>
              <p className="rg-lead">
                Three months of building. <span>One night to launch.</span>
              </p>
              <p role="status" className="rg-sub">
                Tonight you&apos;re an investor: screen the deals, listen to the pitches, then invest ¥1,000,000.
              </p>
            </>
          )}
        </header>

        {stale && step === 0 && <Tip tone="error">Please register again. We couldn&apos;t find your previous registration.</Tip>}
        {inApp && step === 0 && <Tip>Tip: open this page in Safari or Chrome. Your profile is saved in this browser only.</Tip>}
        {state &&
          !state.registration_open &&
          // Before doors it opens later; once the evening has started it was closed on purpose.
          (state.timeline_now === null && !state.quiz_revealed && !state.investing_revealed ? (
            <Tip>Registration isn&apos;t open yet. It opens when doors open at 18:45.</Tip>
          ) : (
            <Tip>Registration is closed right now. Ask the reception desk.</Tip>
          ))}

        <form onSubmit={onSubmit} noValidate>
          <div className="rg-board">
            <div className="rg-sheets">
              <Clip className="rg-clip" />
              {folded > 0 && <div className={`rg-folded ${foldFade}`} data-n={Math.min(folded, 2)} aria-hidden="true" />}
              <div ref={paperRef} className="rg-paper" data-left={STEPS.length - 1 - lyingStep}>
                <div className="rg-stack">{STEPS.map((_, i) => leaf(i, true, i === lyingStep))}</div>
              </div>
              {turningStep !== null && flip && (
                <div key={flip.id} className={`rg-flip ${flip.dir === "down" ? "rg-flip-down" : ""}`} aria-hidden="true" inert>
                  <div
                    className="rg-flip-sheet"
                    ref={(el) => {
                      if (!el) return;
                      // Same height as the sheet on the board, and squashed at the end
                      // into the 60px fold over the clip (it turns on a hinge 14px down).
                      const height = paperRef.current?.offsetHeight;
                      if (height) el.style.minHeight = `${height}px`;
                      el.style.setProperty("--fold-s", String(Math.min(1, 60 / (el.offsetHeight - 14))));
                    }}
                  >
                    <div className="rg-paper">
                      <div className="rg-stack">{leaf(turningStep, false, true)}</div>
                    </div>
                    <div className="rg-flip-back" />
                  </div>
                  <div className="rg-flip-hand">
                    <Hand />
                  </div>
                </div>
              )}
            </div>
          </div>
        </form>
      </div>

      {/* The inside of your helmet: a dark rim and a glare streak over everything. */}
      <div className="rg-visor" aria-hidden="true" />
    </main>
  );
}

export default function RegisterPage() {
  // useSearchParams needs a Suspense boundary so the rest can be prerendered.
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}

