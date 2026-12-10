import type { Sector } from "@/content/sectors";
import { STARTUPS, type StartupId } from "@/content/startups";

// DEMO ONLY (feedback demo, not part of the real event flow).
// Everything in src/app/demo/ can be deleted in one go: nothing else imports it.

/* ---------- startup summary cards (P1 #1) ---------- */

// One card with the same 6 parts for every team.
// All 4 come from the teams' A1 expo posters (2026-12-10).
// "Team to confirm" = the poster doesn't say. Team names come from the expo site.
// NOTE for the real build: "solution" gives away the true Deal Screening
// answer, so in the real app this text must stay on the server until
// screening closes (like answers.server.ts), not in a browser file like this.
export type Summary = {
  problem: string;
  solution: string;
  customer: string;
  evidence: string;
  next: string;
  members: string;
  source: "poster" | "draft";
};

export const SUMMARIES: Record<StartupId, Summary> = {
  aeruba: {
    problem: "Dating apps mean weeks of awkward texting before you ever meet.",
    solution: "Go Open, send a Wave to someone nearby, and meet within 15 minutes. An accepted Wave gives you both the same public meetup spot.",
    customer: "Young people in Tokyo who'd rather meet in real life.",
    evidence: "A working app: live map, Waves and a 15-minute meetup countdown. Sign-ups are open.",
    next: "Team to confirm.",
    members: "Tomoya, Louis, Minh · team Kohkis",
    source: "poster",
  },
  commumate: {
    problem: "93 in 100 older people never join their town's gathering (MHLW survey, FY2024). But they still answer the phone.",
    solution: "Shūkaisho (集会所): pick a time once. At that time the phone rings; press 出る and talk face to face with up to 3 neighbours.",
    customer: "Older people who stay home, and the towns that run local gatherings.",
    evidence: "A working demo you can try from the QR on their poster.",
    next: "A pilot with one city: 4–8 people, four weeks, this winter.",
    members: "Sangyeon, Inkyo, Woojin · team Random Koreans",
    source: "poster",
  },
  folio: {
    problem: "Only 35.8% of students try any career activity in their first two years (Mynavi, Oct 2024).",
    solution: "Short projects from real companies. Every finished project becomes verified proof of what you can do: the company confirms your contribution.",
    customer: "Students from year one, and companies who want fresh ideas without running a full internship program.",
    evidence: "A working app with project matching; the pilot program is open.",
    next: "Run the pilot. Free for students, Folio Pro ¥799/month, companies post projects.",
    members: "Aryyan, Rino, Jason, Aung · team Three Musketeers",
    source: "poster",
  },
  weare: {
    problem: "You see a look you love, but can't tell how it would look on you.",
    solution: "AI try-on with your own photo: discover looks, see them on you, then shop your next look.",
    customer: "Unsure shoppers and fashion explorers.",
    evidence: "A working AI try-on, with before/after photos on their poster.",
    next: "Team to confirm.",
    members: "Konstantin, Gia Linh, Enkhtselmeg · team Beauty Power",
    source: "poster",
  },
};

export const SUMMARY_PARTS: { key: keyof Summary; label: string }[] = [
  { key: "problem", label: "Problem" },
  { key: "solution", label: "Solution" },
  { key: "customer", label: "Customer" },
  { key: "evidence", label: "Evidence so far" },
  { key: "next", label: "What the money is for" },
  { key: "members", label: "Team" },
];

/* ---------- one-tap reasons (P1 #2) ---------- */

export const REASONS = ["Team", "Market", "Product", "Traction", "Social impact", "Other"] as const;
export type Reason = (typeof REASONS)[number];

/* ---------- badge signals (§4) ---------- */

export const HELP_WITH = ["Product", "Design", "Engineering", "Marketing", "Sales", "Finance", "Fundraising", "Japan market"] as const;
export const LOOKING_FOR = ["Feedback", "Co-founder", "Talent", "Internship", "Investor", "Startups to back", "Friends in tech"] as const;

/* ---------- fake people to "scan" (all made up for the demo) ---------- */

export type Person = {
  id: string;
  name: string;
  role: "student" | "investor" | "founder";
  org?: string;
  intro?: string;
  sectors: Sector[];
  helpWith: string[];
  lookingFor: string[];
  linkedin: boolean;
  instagram?: string;
};

export const PEOPLE: Person[] = [
  {
    id: "yui",
    name: "Yui Sato",
    role: "student",
    org: "Keio University",
    intro: "Designing my first app. Ask me about UX!",
    sectors: ["Edtech", "AI", "Consumer"],
    helpWith: ["Design", "Japan market"],
    lookingFor: ["Internship", "Feedback"],
    linkedin: true,
    instagram: "yui.designs",
  },
  {
    id: "daniel",
    name: "Daniel Park",
    role: "investor",
    org: "Shibuya Seed (angel group)",
    intro: "I back consumer apps at the very first cheque.",
    sectors: ["Consumer", "AI", "Fintech"],
    helpWith: ["Fundraising", "Finance"],
    lookingFor: ["Startups to back", "Talent"],
    linkedin: true,
  },
  {
    id: "haruto",
    name: "Haruto Mori",
    role: "student",
    org: "Waseda University",
    intro: "Backend engineer, hackathon addict.",
    sectors: ["Healthtech", "SaaS", "AI"],
    helpWith: ["Engineering"],
    lookingFor: ["Co-founder", "Friends in tech"],
    linkedin: false,
    instagram: "haruto.codes",
  },
  {
    id: "sara",
    name: "Sara Lopez",
    role: "student",
    org: "Exchange student, Sophia University",
    intro: "Marketing student who loves climate startups.",
    sectors: ["Climate", "Consumer"],
    helpWith: ["Marketing", "Sales"],
    lookingFor: ["Internship", "Friends in tech"],
    linkedin: true,
    instagram: "sara.in.tokyo",
  },
  {
    id: "akira",
    name: "Akira Tanaka",
    role: "investor",
    org: "Corporate VC",
    intro: "Hardware and climate. Happy to talk about Japan go-to-market.",
    sectors: ["Hardware", "Climate", "AI"],
    helpWith: ["Fundraising", "Japan market"],
    lookingFor: ["Startups to back", "Talent"],
    linkedin: true,
  },
];

/* ---------- the room, for the results screen (made up) ---------- */

export const ROOM_INVESTORS = 128;

// Capital and backers from everyone else in the room. Folio has the most
// backers but CommuMate the most capital: that is the case "Most Backers"
// (a second award) would cover.
export const ROOM: Record<StartupId, { total: number; backers: number }> = {
  aeruba: { total: 31_450_000, backers: 52 },
  commumate: { total: 38_200_000, backers: 61 },
  folio: { total: 29_050_000, backers: 74 },
  weare: { total: 24_300_000, backers: 44 },
};

// How many of the room's backers picked each reason (made up).
export const ROOM_REASONS: Record<StartupId, Partial<Record<Reason, number>>> = {
  aeruba: { Product: 21, Market: 14, Team: 9, Traction: 3 },
  commumate: { "Social impact": 33, Team: 15, Market: 8, Product: 4 },
  folio: { Market: 26, Product: 20, Team: 16, Traction: 6 },
  weare: { Product: 22, Market: 10, Team: 6, Other: 3 },
};

// Simulated money the room left uninvested (only if partial investing is allowed).
export const ROOM_UNINVESTED = 6_800_000;

export const startupById = (id: string) => STARTUPS.find((s) => s.id === id);

/** One of tonight's startups, with its id narrowed to the 4 real ids. */
export type DemoStartup = (typeof STARTUPS)[number];
