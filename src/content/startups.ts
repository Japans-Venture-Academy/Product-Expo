import type { Sector } from "./sectors";

// PLACEHOLDER: replace with the 5 real bootcamp startups. Each needs one true
// one-line description and two plausible decoys (see "The Assignment" in the plan).
// The correct option index lives in answers.server.ts, never here, because this
// file is shipped to the browser.

export type Startup = {
  id: string;
  name: string;
  sectors: readonly Sector[];
  quizOptions: readonly [string, string, string];
};

export const STARTUPS = [
  {
    id: "aurora",
    name: "Aurora Labs",
    sectors: ["AI", "Healthtech"],
    quizOptions: [
      "A smart mirror that coaches your skincare routine",
      "AI triage that reads clinic intake forms before the doctor does",
      "A marketplace for renting unused hospital equipment",
    ],
  },
  {
    id: "kumo",
    name: "Kumo Pay",
    sectors: ["Fintech", "Consumer"],
    quizOptions: [
      "Split-the-bill payments for groups at izakayas",
      "A crypto savings account for teenagers",
      "Invoice financing for freelance designers",
    ],
  },
  {
    id: "midori",
    name: "Midori Grid",
    sectors: ["Climate", "Hardware"],
    quizOptions: [
      "Solar panels that fold into a backpack",
      "Carbon credits for planting trees on rooftops",
      "Sensors that cut office air-conditioning waste",
    ],
  },
  {
    id: "sensei",
    name: "Sensei Loop",
    sectors: ["Edtech", "AI"],
    quizOptions: [
      "A Japanese tutor that practises speaking with you by voice",
      "Flashcards generated from your lecture recordings",
      "A job board for part-time university tutors",
    ],
  },
  {
    id: "tsugi",
    name: "Tsugi Works",
    sectors: ["SaaS"],
    quizOptions: [
      "Payroll software for convenience-store chains",
      "A shift-swapping app for restaurant staff",
      "Inventory forecasting for small bakeries",
    ],
  },
] as const satisfies readonly Startup[];

export type StartupId = (typeof STARTUPS)[number]["id"];
