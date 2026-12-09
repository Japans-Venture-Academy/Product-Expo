import type { Sector } from "./sectors";

// PLACEHOLDER: replace with the 4 real bootcamp teams (EXPO_CHANGES.md §5).
// Everything in this file is shipped to the browser, so it must never hold an
// answer:
// - the true Deal Screening option index lives in answers.server.ts (ANSWERS);
// - the correct recall option lives in answers.server.ts (RECALL_ANSWERS).
// `hook` and `facts` are shown only once investing opens, but they are in the
// page bundle all night: don't restate the true Deal Screening description in them.

export type RecallQuestion = {
  id: string; // unique across all startups, e.g. "aurora-q1"
  question: string;
  options: readonly [string, string, string];
};

export type Startup = {
  id: string;
  name: string;
  color: string; // "#rrggbb", used on the Term Sheet cards and the stage
  tag: string; // one sector label shown on cards
  sectors: readonly Sector[];
  hook: string; // one line, e.g. "Saved by a billionaire"
  facts: readonly [string, string, string];
  quizOptions: readonly [string, string, string]; // Deal Screening: 1 true + 2 decoys
  recall: readonly [RecallQuestion, RecallQuestion, RecallQuestion]; // asked right after the pitch
};

export const STARTUPS = [
  {
    id: "aurora",
    name: "Aurora Labs",
    color: "#8b5cf6",
    tag: "Healthtech",
    sectors: ["AI", "Healthtech"],
    hook: "The night-shift nurse that never gets tired",
    facts: [
      "Piloting with 3 neighbourhood clinics in Setagaya",
      "Founded by an ER nurse and a machine-learning engineer",
      "Cuts the first-visit wait by about 20 minutes",
    ],
    quizOptions: [
      "A smart mirror that coaches your skincare routine",
      "AI triage that reads clinic intake forms before the doctor does",
      "A marketplace for renting unused hospital equipment",
    ],
    recall: [
      {
        id: "aurora-q1",
        question: "Who is Aurora Labs' first customer?",
        options: ["Large university hospitals", "Small neighbourhood clinics", "Pharmacy chains"],
      },
      {
        id: "aurora-q2",
        question: "How many clinics are in the pilot?",
        options: ["3", "12", "40"],
      },
      {
        id: "aurora-q3",
        question: "What did one of the founders do before Aurora Labs?",
        options: ["Professional gamer", "Patent lawyer", "ER nurse"],
      },
    ],
  },
  {
    id: "kumo",
    name: "Kumo Pay",
    color: "#38bdf8",
    tag: "Fintech",
    sectors: ["Fintech", "Consumer"],
    hook: "No more awkward maths at the end of the night",
    facts: [
      "Everyone at the table pays their share in one tap",
      "Works with PayPay, Suica and credit cards",
      "Used at 120 izakayas around Shibuya",
    ],
    quizOptions: [
      "Split-the-bill payments for groups at izakayas",
      "A crypto savings account for teenagers",
      "Invoice financing for freelance designers",
    ],
    recall: [
      {
        id: "kumo-q1",
        question: "What problem does Kumo Pay solve?",
        options: ["Sending money abroad", "Splitting a group bill", "Paying rent late"],
      },
      {
        id: "kumo-q2",
        question: "How many izakayas already use Kumo Pay?",
        options: ["12", "120", "1,200"],
      },
      {
        id: "kumo-q3",
        question: "Where did the Kumo Pay founders meet?",
        options: ["In a university finance club", "On a ski trip", "At a ramen shop"],
      },
    ],
  },
  {
    id: "midori",
    name: "Midori Grid",
    color: "#4ade80",
    tag: "Climate",
    sectors: ["Climate", "Hardware"],
    hook: "Offices are cooling empty rooms. Midori notices.",
    facts: [
      "Wireless sensors learn how each room is really used",
      "Pays for itself in under a year",
      "Hardware designed and assembled in Osaka",
    ],
    quizOptions: [
      "Solar panels that fold into a backpack",
      "Carbon credits for planting trees on rooftops",
      "Sensors that cut office air-conditioning waste",
    ],
    recall: [
      {
        id: "midori-q1",
        question: "Who pays for Midori Grid?",
        options: ["Home owners", "Rice farmers", "Office building managers"],
      },
      {
        id: "midori-q2",
        question: "How much air-conditioning energy did the pilot save?",
        options: ["5%", "30%", "75%"],
      },
      {
        id: "midori-q3",
        question: "What did the founder build before Midori Grid?",
        options: ["A solar racing car", "A food truck", "A dating app"],
      },
    ],
  },
  {
    id: "sensei",
    name: "Sensei Loop",
    color: "#f59e0b",
    tag: "Edtech",
    sectors: ["Edtech", "AI"],
    hook: "Order at the konbini in Japanese by Friday",
    facts: [
      "Five-minute lessons built around real situations",
      "Corrects your pronunciation while you speak",
      "Started at a JVA bootcamp hackathon",
    ],
    quizOptions: [
      "A Japanese tutor that practises speaking with you by voice",
      "Flashcards generated from your lecture recordings",
      "A job board for part-time university tutors",
    ],
    recall: [
      {
        id: "sensei-q1",
        question: "Who is Sensei Loop built for?",
        options: ["Professional translators", "Japanese high-school students", "Newcomers to Japan"],
      },
      {
        id: "sensei-q2",
        question: "How long is one Sensei Loop lesson?",
        options: ["5 minutes", "30 minutes", "2 hours"],
      },
      {
        id: "sensei-q3",
        question: "Where was Sensei Loop first built?",
        options: ["At a big tech company", "At a JVA bootcamp hackathon", "In a Kyoto temple"],
      },
    ],
  },
] as const satisfies readonly Startup[];

export type StartupId = (typeof STARTUPS)[number]["id"];
export type RecallQuestionId = (typeof STARTUPS)[number]["recall"][number]["id"];

// Every recall question with the startup it belongs to, for lookups by id.
export const RECALL_QUESTIONS: readonly (RecallQuestion & { id: RecallQuestionId; startupId: StartupId })[] =
  STARTUPS.flatMap((s) => s.recall.map((q) => ({ ...q, startupId: s.id })));
