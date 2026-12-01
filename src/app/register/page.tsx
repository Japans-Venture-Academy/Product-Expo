"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { registerAttendee } from "@/actions/attendee";
import { buttonClass, Card, errorTextClass, faintClass, inputClass, labelClass, mutedClass, Notice, Page } from "@/components/ui";
import { SECTORS } from "@/content/sectors";
import { ROLES, type Role } from "@/content/starters";
import { STARTUPS } from "@/content/startups";
import { saveToken, useStoredToken } from "@/lib/identity";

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
  const stale = useSearchParams().get("reason") === "stale";
  const token = useStoredToken();
  const inApp = useIsInAppBrowser();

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
    <Page
      title="Welcome to the JVA Product Expo"
      lead={
        <>
          Three months of building. <span className="text-jva-text">One night to launch.</span>
        </>
      }
    >
      {stale && <Notice tone="error">Please register again — we couldn&apos;t find your previous registration.</Notice>}
      {inApp && (
        <Notice>
          Tip: open this page in Safari or Chrome. Your profile is saved in this browser only.
        </Notice>
      )}
      <form onSubmit={onSubmit} noValidate>
        <Card>
          <label className={labelClass} htmlFor="name">
            Your name
          </label>
          <input id="name" className={`${inputClass} mt-1`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" />
          {errors.name && <p className={errorTextClass}>{errors.name}</p>}

          <fieldset className="mt-5">
            <legend className={labelClass}>I am a…</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {ROLES.map((r) => (
                <label key={r} className={`cursor-pointer rounded-xl border px-2 py-2.5 text-center text-sm capitalize transition-colors ${role === r ? "border-jva-hi/80 bg-jva/20 font-bold text-white shadow-[0_0_18px_-6px_rgba(255,40,30,0.8)]" : "border-white/15 bg-white/[0.03] text-white/70"}`}>
                  <input type="radio" name="role" value={r} className="sr-only" checked={role === r} onChange={() => setRole(r)} />
                  {r}
                </label>
              ))}
            </div>
            {errors.role && <p className={errorTextClass}>{errors.role}</p>}
          </fieldset>

          {role === "founder" && (
            <div className="mt-5">
              <label className={labelClass} htmlFor="startup">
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
              {errors.startupId && <p className={errorTextClass}>{errors.startupId}</p>}
            </div>
          )}

          <label className={`${labelClass} mt-5`} htmlFor="organization">
            School or company <span className={`font-normal normal-case tracking-normal ${faintClass}`}>(optional)</span>
          </label>
          <input id="organization" className={`${inputClass} mt-1`} value={organization} onChange={(e) => setOrganization(e.target.value)} maxLength={80} />
        </Card>

        <Card>
          <fieldset>
            <legend className={labelClass}>Sectors you&apos;re interested in</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SECTORS.map((sector) => (
                <label key={sector} className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition-colors ${sectors.includes(sector) ? "border-transparent bg-gradient-to-r from-orange via-jva to-ember font-medium text-white" : "border-white/15 bg-white/[0.03] text-white/70"}`}>
                  <input type="checkbox" className="sr-only" checked={sectors.includes(sector)} onChange={() => toggleSector(sector)} />
                  {sector}
                </label>
              ))}
            </div>
            {errors.sectors && <p className={errorTextClass}>{errors.sectors}</p>}
          </fieldset>
        </Card>

        <Card>
          <p className={`text-sm ${mutedClass}`}>Shared only with your networking group.</p>
          <label className={`${labelClass} mt-4`} htmlFor="instagram">
            Instagram handle <span className={`font-normal normal-case tracking-normal ${faintClass}`}>(optional)</span>
          </label>
          <input id="instagram" className={`${inputClass} mt-1`} value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@yourhandle" autoCapitalize="none" />
          {errors.instagram && <p className={errorTextClass}>{errors.instagram}</p>}

          <label className={`${labelClass} mt-5`} htmlFor="linkedin">
            LinkedIn profile URL <span className={`font-normal normal-case tracking-normal ${faintClass}`}>(optional)</span>
          </label>
          <input id="linkedin" type="url" className={`${inputClass} mt-1`} value={linkedin} onChange={(e) => setLinkedin(e.target.value)} placeholder="https://www.linkedin.com/in/…" autoCapitalize="none" />
          {errors.linkedin && <p className={errorTextClass}>{errors.linkedin}</p>}
        </Card>

        {message && <Notice tone="error">{message}</Notice>}
        <button type="submit" className={buttonClass} disabled={submitting}>
          {submitting ? "Registering…" : "Join the Expo"}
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
