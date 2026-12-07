"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { registerAttendee } from "@/actions/attendee";
import { buttonClass, Card, Hero, inputClass, Notice, Page } from "@/components/ui";
import { SECTORS } from "@/content/sectors";
import { ROLES, type Role } from "@/content/starters";
import { STARTUPS } from "@/content/startups";
import { saveToken, useStoredToken } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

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

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const stale = params.get("reason") === "stale";
  const token = useStoredToken();
  const inApp = useIsInAppBrowser();
  const { state } = useEventState();
  // The QR on the name cards and the stage opens /register?code=XXXX (F2).
  const [eventCode, setEventCode] = useState(() => params.get("code") ?? "");

  const [name, setName] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [startupId, setStartupId] = useState("");
  const [organization, setOrganization] = useState("");
  const [sectors, setSectors] = useState<string[]>([]);
  const [instagram, setInstagram] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already registered on this phone: go straight to the dashboard.
  useEffect(() => {
    if (token) router.replace("/dashboard");
  }, [token, router]);

  function toggleSector(sector: string) {
    setSectors((current) => (current.includes(sector) ? current.filter((s) => s !== sector) : [...current, sector]));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      const result = await registerAttendee({
        eventCode,
        name,
        role,
        startupId: role === "founder" ? startupId : "",
        organization,
        sectors,
        instagram,
        linkedin,
      });
      if (result.ok) {
        saveToken(result.data.deviceToken);
        router.replace("/dashboard");
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setMessage(result.message);
    } catch {
      setMessage("Couldn't reach the server. Please try again.");
    }
    setSubmitting(false);
  }

  return (
    <Page title="Join the Fund" header={<Hero />}>
      <p className="-mt-4 mb-6 text-center text-sm text-muted">
        Tonight you&apos;re an investor: screen the deals, listen to the pitches, then invest ¥1,000,000.
      </p>
      {stale && <Notice tone="error">Please register again — we couldn&apos;t find your previous registration.</Notice>}
      {inApp && (
        <Notice>
          Tip: open this page in Safari or Chrome. Your profile is saved in this browser only.
        </Notice>
      )}
      {state && !state.registration_open && (
        <Notice>Registration isn&apos;t open yet. It opens when doors open at 18:45.</Notice>
      )}
      <form onSubmit={onSubmit} noValidate>
        <Card>
          <label className="block text-sm font-medium" htmlFor="event-code">
            Event code
          </label>
          <p className="text-xs text-muted">On your name card and on the screen.</p>
          <input
            id="event-code"
            className={`${inputClass} mt-1 font-mono uppercase tracking-wider`}
            value={eventCode}
            onChange={(e) => setEventCode(e.target.value)}
            maxLength={40}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
          />
          {errors.eventCode && <p className="mt-1 text-sm text-warn">{errors.eventCode}</p>}

          <label className="mt-4 block text-sm font-medium" htmlFor="name">
            Your name
          </label>
          <input id="name" className={`${inputClass} mt-1`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" />
          {errors.name && <p className="mt-1 text-sm text-warn">{errors.name}</p>}

          <fieldset className="mt-4">
            <legend className="text-sm font-medium">I am a…</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {ROLES.map((r) => (
                <label key={r} className={`cursor-pointer rounded-full border px-2 py-2.5 text-center text-sm capitalize transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-hot ${role === r ? "border-[rgb(255_60_40/0.6)] bg-linear-to-r from-brand/30 to-[rgb(8_4_6/0.62)] font-bold text-white" : "border-line-2 bg-[rgb(10_6_8/0.45)] text-fg/85"}`}>
                  <input type="radio" name="role" value={r} className="sr-only" checked={role === r} onChange={() => setRole(r)} />
                  {r}
                </label>
              ))}
            </div>
            {errors.role && <p className="mt-1 text-sm text-warn">{errors.role}</p>}
          </fieldset>

          {role === "founder" && (
            <div className="mt-4">
              <label className="block text-sm font-medium" htmlFor="startup">
                Are you pitching today?
              </label>
              <select id="startup" className={`${inputClass} mt-1`} value={startupId} onChange={(e) => setStartupId(e.target.value)}>
                <option value="">Not pitching</option>
                {STARTUPS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {errors.startupId && <p className="mt-1 text-sm text-warn">{errors.startupId}</p>}
            </div>
          )}

          <label className="mt-4 block text-sm font-medium" htmlFor="organization">
            School or company <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="organization" className={`${inputClass} mt-1`} value={organization} onChange={(e) => setOrganization(e.target.value)} maxLength={80} />
        </Card>

        <Card>
          <fieldset>
            <legend className="text-sm font-medium">Sectors you&apos;re interested in</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SECTORS.map((sector) => (
                <label key={sector} className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-hot ${sectors.includes(sector) ? "border-transparent bg-(image:--grad-red) font-bold text-white shadow-[0_6px_18px_-8px_rgb(255_60_40/0.7)]" : "border-line-2 bg-[rgb(10_6_8/0.45)] text-fg/85"}`}>
                  <input type="checkbox" className="sr-only" checked={sectors.includes(sector)} onChange={() => toggleSector(sector)} />
                  {sector}
                </label>
              ))}
            </div>
            {errors.sectors && <p className="mt-1 text-sm text-warn">{errors.sectors}</p>}
          </fieldset>
        </Card>

        <Card>
          <p className="text-[11px] font-bold uppercase tracking-[0.35em] text-brand-text">Socials</p>
          <p className="mt-1 text-sm text-muted">Shared only with your networking group.</p>
          <label className="mt-3 block text-sm font-medium" htmlFor="instagram">
            Instagram handle <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="instagram" className={`${inputClass} mt-1`} value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@yourhandle" autoCapitalize="none" />
          {errors.instagram && <p className="mt-1 text-sm text-warn">{errors.instagram}</p>}

          <label className="mt-4 block text-sm font-medium" htmlFor="linkedin">
            LinkedIn profile URL <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="linkedin" type="url" className={`${inputClass} mt-1`} value={linkedin} onChange={(e) => setLinkedin(e.target.value)} placeholder="https://www.linkedin.com/in/…" autoCapitalize="none" />
          {errors.linkedin && <p className="mt-1 text-sm text-warn">{errors.linkedin}</p>}
        </Card>

        {message && <Notice tone="error">{message}</Notice>}
        <button type="submit" className={buttonClass} disabled={submitting}>
          {submitting ? "Joining…" : "Join the Fund"}
        </button>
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
