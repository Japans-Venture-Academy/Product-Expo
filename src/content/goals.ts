// "What are you here for?" on the sign-up page. Optional, pick any.
// Shown on "Meet your match" cards and used to rank matches.
// To change the choices, edit the labels; keep each `id` stable once the
// event has started, because saved profiles store the ids.

export const GOALS = [
  { id: "internship", label: "Find an internship" },
  { id: "startups", label: "Meet startups" },
  { id: "invest", label: "Invest" },
  { id: "hire", label: "Hire talent" },
  { id: "cofounder", label: "Find a co-founder" },
  { id: "explore", label: "Just exploring" },
] as const;

export type GoalId = (typeof GOALS)[number]["id"];

export const goalLabel = (id: string): string => GOALS.find((g) => g.id === id)?.label ?? id;
