import type { Sector } from "./sectors";

// PLACEHOLDER: replace with the real internship board. Attendees are recommended
// the internship with the most sector overlap with their own sectors.

export type Internship = {
  id: string;
  company: string;
  role: string;
  sectors: readonly Sector[];
  description: string;
  booth?: string; // set when the company has a booth at the expo
};

// The startups' booths are open during networking (20:10–20:50).
const BOOTH = "Visit their booth 20:10–20:50";

export const INTERNSHIPS: readonly Internship[] = [
  {
    id: "aurora-ml",
    company: "Aurora Labs",
    role: "Machine learning intern",
    sectors: ["AI", "Healthtech"],
    description: "Help label and evaluate clinic intake data.",
    booth: BOOTH,
  },
  {
    id: "kumo-growth",
    company: "Kumo Pay",
    role: "Growth marketing intern",
    sectors: ["Fintech", "Consumer"],
    description: "Run campus campaigns and measure sign-ups.",
    booth: BOOTH,
  },
  {
    id: "midori-hw",
    company: "Midori Grid",
    role: "Hardware prototyping intern",
    sectors: ["Climate", "Hardware"],
    description: "Assemble and test sensor prototypes.",
    booth: BOOTH,
  },
  {
    id: "sensei-content",
    company: "Sensei Loop",
    role: "Learning content intern",
    sectors: ["Edtech", "SaaS"],
    description: "Write and test lessons with real learners.",
    booth: BOOTH,
  },
];
