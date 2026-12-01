import { GOALS, type GoalId } from "@/content/goals";
import { SECTORS, type Sector } from "@/content/sectors";
import { ROLES, type Role } from "@/content/starters";
import { STARTUPS, type StartupId } from "@/content/startups";

// Registration input validation (R3/D15). Runs inside the register server
// action; the form's own checks are only a convenience.

export type Registration = {
  name: string;
  role: Role;
  organization: string | null;
  sectors: Sector[];
  instagram: string | null;
  linkedin: string | null;
  startupId: StartupId | null;
  email: string;
  intro: string | null;
  lookingFor: GoalId[];
  showInMatches: boolean;
};

export type FieldErrors = Partial<Record<keyof Registration, string>>;

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const INSTAGRAM_HANDLE = /^[A-Za-z0-9._]{1,30}$/;

// Instagram is stored as a bare handle; the profile link is built by the app
// (instagramUrl), so user input never becomes an href directly.
export function normalizeInstagram(input: string): Result<string | null> {
  const handle = input.trim().replace(/^@/, "");
  if (handle === "") return { ok: true, value: null };
  if (!INSTAGRAM_HANDLE.test(handle)) {
    return { ok: false, error: "Use your Instagram handle, e.g. @jva.tokyo" };
  }
  return { ok: true, value: handle };
}

export function instagramUrl(handle: string): string {
  return `https://instagram.com/${encodeURIComponent(handle)}`;
}

// LinkedIn must be an https URL on linkedin.com or one of its subdomains.
// A suffix check alone would accept "evillinkedin.com", hence the dot.
export function normalizeLinkedIn(input: string): Result<string | null> {
  const raw = input.trim();
  if (raw === "") return { ok: true, value: null };
  const error = "Paste your LinkedIn profile link (https://www.linkedin.com/in/…)";
  if (raw.length > 200) return { ok: false, error };
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error };
  }
  const host = url.hostname.toLowerCase();
  const isLinkedIn = host === "linkedin.com" || host.endsWith(".linkedin.com");
  if (url.protocol !== "https:" || !isLinkedIn || url.username || url.password) {
    return { ok: false, error };
  }
  return { ok: true, value: url.toString() };
}

// Deliberately loose: one @, something on each side, a dot in the domain.
// Anything stricter rejects real addresses; organizers can follow up on typos.
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function normalizeEmail(input: string): Result<string> {
  const email = input.trim().toLowerCase();
  if (email === "") return { ok: false, error: "Enter your email" };
  if (email.length > 254 || !EMAIL.test(email)) return { ok: false, error: "That doesn't look like an email, e.g. aiko@gmail.com" };
  return { ok: true, value: email };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function validateRegistration(
  raw: unknown,
): { ok: true; value: Registration } | { ok: false; fieldErrors: FieldErrors } {
  const input = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const fieldErrors: FieldErrors = {};

  const name = asString(input.name).trim();
  if (name.length < 1 || name.length > 60) fieldErrors.name = "Enter your name (up to 60 characters)";

  const role = asString(input.role) as Role;
  if (!ROLES.includes(role)) fieldErrors.role = "Pick student or investor";

  const organization = asString(input.organization).trim();
  if (organization.length > 80) fieldErrors.organization = "Up to 80 characters";

  const rawSectors = Array.isArray(input.sectors) ? input.sectors : [];
  const sectors = [...new Set(rawSectors)].filter((s): s is Sector =>
    (SECTORS as readonly unknown[]).includes(s),
  );
  if (sectors.length !== rawSectors.length || sectors.length === 0) {
    fieldErrors.sectors = "Pick at least one sector";
  }

  const instagram = normalizeInstagram(asString(input.instagram));
  if (!instagram.ok) fieldErrors.instagram = instagram.error;

  const linkedin = normalizeLinkedIn(asString(input.linkedin));
  if (!linkedin.ok) fieldErrors.linkedin = linkedin.error;

  const email = normalizeEmail(asString(input.email));
  if (!email.ok) fieldErrors.email = email.error;

  // One line, whitespace collapsed so it can't push the card layout around.
  const intro = asString(input.intro).replace(/\s+/g, " ").trim();
  if (intro.length > 100) fieldErrors.intro = "Keep it to 100 characters";

  const rawGoals = Array.isArray(input.lookingFor) ? input.lookingFor : [];
  // Duplicates are dropped quietly; anything not on the list is an error.
  const uniqueGoals = [...new Set(rawGoals)];
  const lookingFor = uniqueGoals.filter((g): g is GoalId => GOALS.some((goal) => goal.id === g));
  if (lookingFor.length !== uniqueGoals.length) fieldErrors.lookingFor = "Pick from the list";

  // Only someone pitching names a startup, and they are stored as a founder so
  // they can't invest in it. The form sends role "founder" when a startup is
  // picked; everyone else is a student or investor.
  const startupInput = asString(input.startupId);
  let startupId: StartupId | null = null;
  if (startupInput !== "") {
    const startup = STARTUPS.find((s) => s.id === startupInput);
    if (!startup || role !== "founder") fieldErrors.startupId = "Pick a startup from the list";
    else startupId = startup.id;
  }

  if (Object.keys(fieldErrors).length > 0 || !instagram.ok || !linkedin.ok || !email.ok) {
    return { ok: false, fieldErrors };
  }
  return {
    ok: true,
    value: {
      name,
      role,
      organization: organization || null,
      sectors,
      instagram: instagram.value,
      linkedin: linkedin.value,
      startupId,
      email: email.value,
      intro: intro || null,
      lookingFor,
      showInMatches: input.showInMatches === true,
    },
  };
}
