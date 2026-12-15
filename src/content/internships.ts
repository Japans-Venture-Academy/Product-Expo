import type { Sector } from "./sectors";

// The 5 cohort startups are hiring at their booths during networking (expo site,
// 2026-12-10). The exact roles aren't public yet, so each entry points people to
// the booth. Add other companies with a booth here once the organizers confirm
// the list (EXPO_CHANGES.md §5). Attendees are recommended the internship with
// the most sector overlap with their own sectors.

export type Internship = {
  id: string;
  company: string;
  role: string;
  sectors: readonly Sector[];
  description: string;
  booth?: string; // set when the company has a booth at the expo
};

// The startups' booths are open during networking (21:00–21:30).
const BOOTH = "Visit their booth 21:00–21:30";

export const INTERNSHIPS: readonly Internship[] = [
  {
    id: "aeruba-booth",
    company: "Aeruba",
    role: "Internships & startup roles",
    sectors: ["Consumer"],
    description: "Meet Tomoya, Louis and Minh and ask what they're hiring for.",
    booth: BOOTH,
  },
  {
    id: "commumate-booth",
    company: "CommuMate",
    role: "Internships & startup roles",
    sectors: ["Healthtech", "Consumer"],
    description: "Meet Sangyeon, Inkyo and Woojin and ask what they're hiring for.",
    booth: BOOTH,
  },
  {
    id: "folio-booth",
    company: "Folio",
    role: "Internships & startup roles",
    sectors: ["Edtech", "SaaS"],
    description: "Meet Rino, Aryyan, Aung and Jason and ask what they're hiring for.",
    booth: BOOTH,
  },
  {
    id: "weare-booth",
    company: "WEARÉ",
    role: "Internships & startup roles",
    sectors: ["AI", "Consumer"],
    description: "Meet Konstantin, Gia Linh and Enkhtselmeg and ask what they're hiring for.",
    booth: BOOTH,
  },
  {
    id: "cogita-booth",
    company: "Cogita",
    role: "Internships & startup roles",
    sectors: ["AI"], // PLACEHOLDER until Cogita confirms
    description: "Meet the Cogita team and ask what they're hiring for.",
    booth: BOOTH,
  },
];
