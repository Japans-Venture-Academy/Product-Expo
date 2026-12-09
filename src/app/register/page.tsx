"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";

import { registerAttendee } from "@/actions/attendee";
import {
  buttonClass,
  Card,
  errorTextClass,
  faintClass,
  inputClass,
  labelClass,
  mutedClass,
  Notice,
  Page,
  secondaryButtonClass,
} from "@/components/ui";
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

const STEPS = [
  { title: "About you", hint: "The basics, so people know who they're talking to." },
  { title: "Your interests", hint: "We use these to match you with people, startups and internships." },
  { title: "Stay connected", hint: "How people can find you after today." },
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

const optional = <span className={`font-normal ${faintClass}`}>(optional)</span>;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className={errorTextClass}>
      {message}
    </p>
  );
}

function Chip({ checked, onChange, children, type = "checkbox", name }: { checked: boolean; onChange: () => void; children: ReactNode; type?: "checkbox" | "radio"; name?: string }) {
  return (
    <label
      className={`cursor-pointer select-none rounded-full border px-3.5 py-2 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-jva-hi ${
        checked ? "border-transparent bg-gradient-to-r from-orange via-jva to-ember font-medium text-white" : "border-white/15 bg-white/[0.03] text-white/75"
      }`}
    >
      <input type={type} name={name} className="sr-only" checked={checked} onChange={onChange} />
      {checked && type === "checkbox" && (
        <span aria-hidden="true" className="mr-1">
          ✓
        </span>
      )}
      {children}
    </label>
  );
}

function Progress({ step }: { step: number }) {
  return (
    <div className="mb-4">
      <div className="flex gap-1.5" aria-hidden="true">
        {STEPS.map((s, i) => (
          <span
            key={s.title}
            className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i <= step ? "bg-gradient-to-r from-orange to-jva" : "bg-white/10"}`}
          />
        ))}
      </div>
      <p className="eyebrow mt-3">
        Step {step + 1} of {STEPS.length}
      </p>
    </div>
  );
}

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const stale = params.get("reason") === "stale";
  const token = useStoredToken();
  const inApp = useIsInAppBrowser();
  const { state } = useEventState();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [step, setStep] = useState(0);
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

  // On a new step, start at the top and move screen-reader focus to its title.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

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
      if (eventCode.trim() === "") found.eventCode = "Enter the event code from your name card or the screen";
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
      // Go back to the first step that has a problem.
      const steps = Object.keys(fieldErrors).map((f) => FIELD_STEP[f] ?? step);
      if (steps.length > 0) setStep(Math.min(...steps));
    } catch {
      setMessage("Couldn't reach the server. Please check your connection and try again.");
    }
    setSubmitting(false);
  }

  // Enter on a phone keyboard submits the form: treat it as "Next" until the last step.
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = checkStep(step);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setMessage(null);
    if (step < STEPS.length - 1) setStep(step + 1);
    else void submit();
  }

  const describedBy = (field: string, hint?: string) => [errors[field] ? `${field}-error` : "", hint ?? ""].filter(Boolean).join(" ") || undefined;

  return (
    <Page
      title="Join the Fund"
      lead={
        step === 0 ? (
          <>
            Three months of building. <span className="text-jva-text">One night to launch.</span>
          </>
        ) : undefined
      }
      subtitle={
        step === 0 ? "Tonight you're an investor: screen the deals, listen to the pitches, then invest ¥1,000,000." : undefined
      }
    >
      {stale && step === 0 && <Notice tone="error">Please register again. We couldn&apos;t find your previous registration.</Notice>}
      {inApp && step === 0 && <Notice>Tip: open this page in Safari or Chrome. Your profile is saved in this browser only.</Notice>}
      {state && !state.registration_open && <Notice>Registration isn&apos;t open yet. It opens when doors open at 18:45.</Notice>}

      <Progress step={step} />

      <form onSubmit={onSubmit} noValidate>
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold tracking-tight focus:outline-none">
          {STEPS[step].title}
        </h2>
        <p className={`mb-4 mt-1 text-sm ${mutedClass}`}>{STEPS[step].hint}</p>

        {step === 0 && (
          <Card key="about">
            <label className={labelClass} htmlFor="event-code">
              Event code
            </label>
            <input
              id="event-code"
              className={`${inputClass} mt-1.5 font-mono uppercase tracking-wider`}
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
            <p id="event-code-hint" className={`mt-1.5 text-xs ${faintClass}`}>
              On your name card and on the screen.
            </p>
            <FieldError id="eventCode-error" message={errors.eventCode} />

            <label className={`${labelClass} mt-5`} htmlFor="name">
              Your name
            </label>
            <input
              id="name"
              className={`${inputClass} mt-1.5`}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearError("name");
              }}
              maxLength={60}
              autoComplete="name"
              enterKeyHint="next"
              aria-invalid={!!errors.name}
              aria-describedby={describedBy("name")}
            />
            <FieldError id="name-error" message={errors.name} />

            <fieldset className="mt-5" disabled={!!pitching} aria-describedby={describedBy("role")}>
              <legend className={labelClass}>I am a…</legend>
              <div className={`mt-2 grid grid-cols-2 gap-2 transition-opacity ${pitching ? "opacity-40" : ""}`}>
                {AUDIENCE_ROLES.map((r) => (
                  <label
                    key={r}
                    className={`cursor-pointer rounded-xl border px-2 py-3 text-center text-sm capitalize transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-jva-hi ${
                      role === r && !pitching
                        ? "border-jva-hi/80 bg-jva/20 font-bold text-white shadow-[0_0_18px_-6px_rgba(255,40,30,0.8)]"
                        : "border-white/15 bg-white/[0.03] text-white/70"
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={r}
                      className="sr-only"
                      checked={role === r}
                      onChange={() => {
                        setRole(r);
                        clearError("role");
                      }}
                    />
                    {r}
                  </label>
                ))}
              </div>
              <FieldError id="role-error" message={errors.role} />
            </fieldset>

            <label className={`${labelClass} mt-5`} htmlFor="organization">
              School or company {optional}
            </label>
            <input
              id="organization"
              className={`${inputClass} mt-1.5`}
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              maxLength={80}
              autoComplete="organization"
              placeholder="e.g. Keio University, Mercari"
              enterKeyHint="next"
            />

            <details className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5" open={!!pitching}>
              <summary className="cursor-pointer text-sm font-medium text-white/80">Pitching on stage today?</summary>
              <label className={`${labelClass} mt-3`} htmlFor="startup">
                Which startup are you pitching with?
              </label>
              <select
                id="startup"
                className={`${inputClass} mt-1.5`}
                value={startupId}
                onChange={(e) => {
                  setStartupId(e.target.value);
                  clearError("role");
                  clearError("startupId");
                }}
              >
                <option value="">I&apos;m not pitching</option>
                {STARTUPS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {pitching && (
                <p className={`mt-2 text-xs leading-relaxed ${mutedClass}`}>
                  You&apos;ll be listed as a founder of {pitching.name}. Founders can invest in every startup except their own.
                </p>
              )}
              <FieldError id="startupId-error" message={errors.startupId} />
            </details>
          </Card>
        )}

        {step === 1 && (
          <Card key="interests">
            <fieldset aria-describedby={describedBy("sectors")}>
              <legend className={labelClass}>Sectors you&apos;re interested in</legend>
              <p className={`mt-0.5 text-xs ${faintClass}`}>
                Pick at least one{sectors.length > 0 ? ` · ${sectors.length} selected` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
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

            <div className="mt-6 border-t border-white/[0.07]" aria-hidden="true" />
            <fieldset className="mt-5" aria-describedby={describedBy("lookingFor")}>
              <legend className={labelClass}>What are you here for? {optional}</legend>
              <p className={`mt-0.5 text-xs ${faintClass}`}>Pick any. It helps the right people find you.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {GOALS.map((goal) => (
                  <Chip key={goal.id} checked={lookingFor.includes(goal.id)} onChange={() => setLookingFor((current) => toggle(current, goal.id))}>
                    {goal.label}
                  </Chip>
                ))}
              </div>
              <FieldError id="lookingFor-error" message={errors.lookingFor} />
            </fieldset>
          </Card>
        )}

        {step === 2 && (
          <>
            <Card key="contact">
              <label className={labelClass} htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                className={`${inputClass} mt-1.5`}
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
              <p id="email-hint" className={`mt-1.5 text-xs ${faintClass}`}>
                Only the organizers see this.
              </p>
              <FieldError id="email-error" message={errors.email} />

              <label className={`${labelClass} mt-5`} htmlFor="linkedin">
                LinkedIn profile link {optional}
              </label>
              <input
                id="linkedin"
                type="url"
                inputMode="url"
                className={`${inputClass} mt-1.5`}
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

              <label className={`${labelClass} mt-5`} htmlFor="instagram">
                Instagram handle {optional}
              </label>
              <input
                id="instagram"
                className={`${inputClass} mt-1.5`}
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

              <label className={`${labelClass} mt-5`} htmlFor="intro">
                One line about you {optional}
              </label>
              <input
                id="intro"
                className={`${inputClass} mt-1.5`}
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
              <p id="intro-count" className={`mt-1.5 text-right text-xs tabular-nums ${faintClass}`}>
                {intro.length}/{INTRO_MAX}
              </p>
              <FieldError id="intro-error" message={errors.intro} />
              <p className={`mt-3 text-xs leading-relaxed ${faintClass}`}>
                Your links and intro are shared with your networking group.
              </p>
            </Card>

            <Card key="match" live={showInMatches}>
              <label className="flex cursor-pointer items-start justify-between gap-4">
                <span>
                  <span className="block text-base font-bold">Meet your match</span>
                  <span id="match-hint" className={`mt-1 block text-sm leading-relaxed ${mutedClass}`}>
                    Show your profile on everyone&apos;s home page so people who share your interests can find you. Your email
                    stays private, and you can switch this off any time.
                  </span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className="peer sr-only"
                  checked={showInMatches}
                  onChange={(e) => setShowInMatches(e.target.checked)}
                  aria-describedby="match-hint"
                />
                <span
                  aria-hidden="true"
                  className={`relative mt-1 h-7 w-12 shrink-0 rounded-full border transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-jva-hi ${
                    showInMatches ? "border-transparent bg-gradient-to-r from-orange to-jva" : "border-white/20 bg-white/10"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow transition-transform ${showInMatches ? "translate-x-[22px]" : "translate-x-0.5"}`}
                  />
                </span>
              </label>
            </Card>
          </>
        )}

        {message && <Notice tone="error">{message}</Notice>}

        <div className="mt-2 flex gap-3">
          {step > 0 && (
            <button
              type="button"
              className={`${secondaryButtonClass} min-h-12 px-5 text-base`}
              onClick={() => {
                setErrors({});
                setMessage(null);
                setStep(step - 1);
              }}
              disabled={submitting}
            >
              Back
            </button>
          )}
          <button type="submit" className={`${buttonClass} flex-1`} disabled={submitting}>
            {step < STEPS.length - 1 ? "Next" : submitting ? "Joining…" : "Join the Fund"}
          </button>
        </div>
        {step === STEPS.length - 1 && (
          <p className={`mt-3 text-center text-xs ${faintClass}`}>No password needed. Your profile is saved on this phone.</p>
        )}
      </form>
    </Page>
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
