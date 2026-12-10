import "server-only";

// The event code (F2) is printed on the name cards and shown on the /stage
// page. It lives only in the server-only EVENT_CODE env var: never read it in
// client code, and only send it to a browser that passed isAdmin().

function normalize(code: string): string {
  return code.trim().toUpperCase();
}

// The configured code, or null when EVENT_CODE is missing or blank (then
// nobody can register, and the admin panel says so).
export function eventCode(): string | null {
  const code = normalize(process.env.EVENT_CODE ?? "");
  return code === "" ? null : code;
}

// Case-insensitive; surrounding spaces are ignored.
export function eventCodeMatches(input: unknown): boolean {
  const expected = eventCode();
  return expected !== null && typeof input === "string" && normalize(input) === expected;
}
