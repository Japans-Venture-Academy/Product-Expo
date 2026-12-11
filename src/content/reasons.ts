// One-tap investment reasons (approved by the owner on 2026-12-11). After
// investing, each attendee may tag every startup they backed with one of
// these. Organizers see the counts in /admin and share them with the founders.
// The ids must match the check constraint in
// supabase/migrations/20261211062734_invest_reasons.sql.
export const INVEST_REASONS = [
  { id: "team", label: "Team" },
  { id: "market", label: "Market" },
  { id: "product", label: "Product" },
  { id: "traction", label: "Traction" },
  { id: "impact", label: "Impact" },
] as const;

export type InvestReason = (typeof INVEST_REASONS)[number]["id"];
