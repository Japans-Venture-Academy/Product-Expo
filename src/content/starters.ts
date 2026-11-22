import type { Sector } from "./sectors";

// PLACEHOLDER: conversation starters shown on the group page. Picked by the
// group's top shared sectors and its role mix.

export const ROLES = ["founder", "student", "investor"] as const;
export type Role = (typeof ROLES)[number];

// Record<Sector, …> makes tsc fail if a sector has no starters.
export const STARTERS_BY_SECTOR: Record<Sector, readonly string[]> = {
  AI: ["Which AI tool do you actually use every day?", "What should AI never be allowed to decide?"],
  Fintech: ["What's the most annoying payment you make each month?", "Cash or cashless in five years?"],
  Healthtech: ["What would make visiting a clinic less painful?", "Would you trust an AI diagnosis?"],
  Edtech: ["What's the best class you ever took, and why?", "How do you learn a new skill fast?"],
  Climate: ["What's one habit you changed for the climate?", "Which climate problem feels most solvable?"],
  Consumer: ["What app did you download most recently?", "What product do you recommend to everyone?"],
  SaaS: ["Which work tool would you pay for yourself?", "What spreadsheet should be a product?"],
  Hardware: ["What gadget do you wish existed?", "What's the hardest part of building physical products?"],
};

export const STARTERS_BY_ROLE: Record<Role, readonly string[]> = {
  founder: ["Founders: what's the biggest thing you learned in the bootcamp?"],
  student: ["Students: what would you want to build if you started a company?"],
  investor: ["Investors: what made you invest in your first startup?"],
};

export const GENERAL_STARTERS: readonly string[] = [
  "Which pitch today surprised you the most?",
  "Where did you put most of your virtual yen, and why?",
];
