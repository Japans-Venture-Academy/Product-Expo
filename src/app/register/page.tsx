"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { registerAttendee } from "@/actions/attendee";
import { buttonClass, Card, inputClass, Notice, Page } from "@/components/ui";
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
    <Page title="Welcome to the JVA Product Expo">
      {stale && <Notice tone="error">Please register again — we couldn&apos;t find your previous registration.</Notice>}
      {inApp && (
        <Notice>
          Tip: open this page in Safari or Chrome. Your profile is saved in this browser only.
        </Notice>
      )}
      <form onSubmit={onSubmit} noValidate>
        <Card>
          <label className="block text-sm font-medium" htmlFor="name">
            Your name
          </label>
          <input id="name" className={`${inputClass} mt-1`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" />
          {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}

          <fieldset className="mt-4">
            <legend className="text-sm font-medium">I am a…</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {ROLES.map((r) => (
                <label key={r} className={`rounded-lg border px-2 py-2 text-center text-sm capitalize ${role === r ? "border-indigo-600 bg-indigo-50 font-semibold" : "border-gray-300"}`}>
                  <input type="radio" name="role" value={r} className="sr-only" checked={role === r} onChange={() => setRole(r)} />
                  {r}
                </label>
              ))}
            </div>
            {errors.role && <p className="mt-1 text-sm text-red-600">{errors.role}</p>}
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
              {errors.startupId && <p className="mt-1 text-sm text-red-600">{errors.startupId}</p>}
            </div>
          )}

          <label className="mt-4 block text-sm font-medium" htmlFor="organization">
            School or company <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input id="organization" className={`${inputClass} mt-1`} value={organization} onChange={(e) => setOrganization(e.target.value)} maxLength={80} />
        </Card>

        <Card>
          <fieldset>
            <legend className="text-sm font-medium">Sectors you&apos;re interested in</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SECTORS.map((sector) => (
                <label key={sector} className={`rounded-full border px-3 py-1 text-sm ${sectors.includes(sector) ? "border-indigo-600 bg-indigo-600 text-white" : "border-gray-300"}`}>
                  <input type="checkbox" className="sr-only" checked={sectors.includes(sector)} onChange={() => toggleSector(sector)} />
                  {sector}
                </label>
              ))}
            </div>
            {errors.sectors && <p className="mt-1 text-sm text-red-600">{errors.sectors}</p>}
          </fieldset>
        </Card>

        <Card>
          <p className="text-sm text-gray-600">Shared only with your networking group.</p>
          <label className="mt-3 block text-sm font-medium" htmlFor="instagram">
            Instagram handle <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input id="instagram" className={`${inputClass} mt-1`} value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@yourhandle" autoCapitalize="none" />
          {errors.instagram && <p className="mt-1 text-sm text-red-600">{errors.instagram}</p>}

          <label className="mt-4 block text-sm font-medium" htmlFor="linkedin">
            LinkedIn profile URL <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input id="linkedin" type="url" className={`${inputClass} mt-1`} value={linkedin} onChange={(e) => setLinkedin(e.target.value)} placeholder="https://www.linkedin.com/in/…" autoCapitalize="none" />
          {errors.linkedin && <p className="mt-1 text-sm text-red-600">{errors.linkedin}</p>}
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
