// Sectors attendees pick at registration. Exported `as const` so `Sector` is a
// union type: internships and conversation starters can only use these values.
export const SECTORS = [
  "AI",
  "Fintech",
  "Healthtech",
  "Edtech",
  "Climate",
  "Consumer",
  "SaaS",
  "Hardware",
] as const;

export type Sector = (typeof SECTORS)[number];
