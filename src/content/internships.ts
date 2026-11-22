import type { Sector } from "./sectors";

// PLACEHOLDER: replace with the real internship board. Attendees are recommended
// the internship with the most sector overlap with their own sectors.

export type Internship = {
  id: string;
  company: string;
  role: string;
  sectors: readonly Sector[];
  description: string;
};

export const INTERNSHIPS: readonly Internship[] = [
  {
    id: "aurora-ml",
    company: "Aurora Labs",
    role: "Machine learning intern",
    sectors: ["AI", "Healthtech"],
    description: "Help label and evaluate clinic intake data.",
  },
  {
    id: "kumo-growth",
    company: "Kumo Pay",
    role: "Growth marketing intern",
    sectors: ["Fintech", "Consumer"],
    description: "Run campus campaigns and measure sign-ups.",
  },
  {
    id: "midori-hw",
    company: "Midori Grid",
    role: "Hardware prototyping intern",
    sectors: ["Climate", "Hardware"],
    description: "Assemble and test sensor prototypes.",
  },
  {
    id: "tsugi-fe",
    company: "Tsugi Works",
    role: "Frontend engineering intern",
    sectors: ["SaaS", "Edtech"],
    description: "Build dashboard features in React.",
  },
];
