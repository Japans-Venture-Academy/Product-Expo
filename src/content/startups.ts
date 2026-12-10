import type { Sector } from "./sectors";

// The 4 teams of JVA's 8th cohort. Names, team names, members and what each
// startup does come from the expo site (jvastartupbootcamp.vercel.app/expo.html,
// read 2026-12-10). DRAFT until the teams confirm: color, tag, hook, facts and
// the 2 decoys. The recall questions are drafts built only from the site; the
// Lab rewrites them from the final decks (due Sat 12 Dec, EXPO_CHANGES.md §5).
// Everything in this file is shipped to the browser, so it must never hold an
// answer:
// - the true Deal Screening option index lives in answers.server.ts (ANSWERS);
// - the correct recall option lives in answers.server.ts (RECALL_ANSWERS).
// `hook` and `facts` are shown only once investing opens, but they are in the
// page bundle all night: don't restate the true Deal Screening description in them.

export type RecallQuestion = {
  id: string; // unique across all startups, e.g. "aeruba-q1"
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
    id: "aeruba",
    name: "Aeruba",
    color: "#f472b6",
    tag: "Dating",
    sectors: ["Consumer"],
    hook: "Less screen time, more real life",
    facts: [
      "Built by team Kohkis: Tomoya, Louis and Minh",
      "Made for young people in Tokyo who love going out",
      "Real-life meetings instead of endless chats",
    ],
    quizOptions: [
      "An app that seats strangers together for group dinners at Tokyo restaurants",
      "A dating app where you meet someone real nearby within 15 minutes, no swiping",
      "A travel app that books last-minute weekend flights to beach islands",
    ],
    recall: [
      {
        id: "aeruba-q1",
        question: "Who is Aeruba made for?",
        options: [
          "Couples planning their wedding",
          "Young people in Tokyo who like going out",
          "Tourists on a weekend in Tokyo",
        ],
      },
      {
        id: "aeruba-q2",
        question: "How soon does Aeruba get you meeting someone nearby?",
        options: ["Within 15 minutes", "Within 2 hours", "Within a week"],
      },
      {
        id: "aeruba-q3",
        question: "What is the name of the team behind Aeruba?",
        options: ["Beauty Power", "Three Musketeers", "Kohkis"],
      },
    ],
  },
  {
    id: "commumate",
    name: "CommuMate",
    color: "#f59e0b",
    tag: "Eldercare",
    sectors: ["Healthtech", "Consumer"],
    hook: "Nobody should feel left alone",
    facts: [
      "Built by team Random Koreans: Sangyeon, Inkyo and Woojin",
      "Its Japanese name is コミュメイト",
      "Lets people meet and talk without leaving home",
    ],
    quizOptions: [
      "A carpool app that pairs neighbours who commute the same route",
      "A flatmate finder for international students moving to Tokyo",
      "An online village hall where elders meet and talk with each other",
    ],
    recall: [
      {
        id: "commumate-q1",
        question: "Who is CommuMate for?",
        options: ["Elders at risk of feeling isolated", "Commuters who drive to work", "New parents in Tokyo"],
      },
      {
        id: "commumate-q2",
        question: "How many people are on the CommuMate team?",
        options: ["2", "3", "5"],
      },
      {
        id: "commumate-q3",
        question: "What is the CommuMate team called?",
        options: ["Random Koreans", "Kohkis", "Three Musketeers"],
      },
    ],
  },
  {
    id: "folio",
    name: "Folio",
    color: "#38bdf8",
    tag: "Edtech",
    sectors: ["Edtech", "SaaS"],
    hook: "Your CV starts before graduation",
    facts: [
      "Built by team Three Musketeers: Rino, Aryyan, Aung and Jason",
      "Made for university students",
      "Connects students with companies",
    ],
    quizOptions: [
      "Short-term projects with companies that give students hands-on experience",
      "An app that invests your spare change into a starter stock portfolio",
      "A website builder that turns art students' work into an online portfolio",
    ],
    recall: [
      {
        id: "folio-q1",
        question: "What does Folio give students?",
        options: [
          "Cheaper textbooks through a student marketplace",
          "Scholarships to study abroad for a semester",
          "Hands-on experience from short company projects",
        ],
      },
      {
        id: "folio-q2",
        question: "How many people are on the Folio team?",
        options: ["3", "4", "5"],
      },
      {
        id: "folio-q3",
        question: "What is the Folio team called?",
        options: ["Three Musketeers", "Random Koreans", "Beauty Power"],
      },
    ],
  },
  {
    id: "weare",
    name: "WEARÉ",
    color: "#a78bfa",
    tag: "Fashion",
    sectors: ["AI", "Consumer"],
    hook: "Try the look before it's yours",
    facts: [
      "Built by team Beauty Power: Konstantin, Gia Linh and Enkhtselmeg",
      "Powered by AI",
      "For anyone who loves fashion and beauty",
    ],
    quizOptions: [
      "An AI that plans outfits from the clothes already in your wardrobe",
      "An AI app that finds your next look and shows it on you",
      "A rental service for designer outfits, one night at a time",
    ],
    recall: [
      {
        id: "weare-q1",
        question: "What can you do with a look on WEARÉ before it's yours?",
        options: ["See it on yourself", "Rent it for one night", "Get it tailored"],
      },
      {
        id: "weare-q2",
        question: "How many people are on the WEARÉ team?",
        options: ["3", "5", "7"],
      },
      {
        id: "weare-q3",
        question: "What is the WEARÉ team called?",
        options: ["Kohkis", "Beauty Power", "Random Koreans"],
      },
    ],
  },
] as const satisfies readonly Startup[];

export type StartupId = (typeof STARTUPS)[number]["id"];
export type RecallQuestionId = (typeof STARTUPS)[number]["recall"][number]["id"];

// Every recall question with the startup it belongs to, for lookups by id.
export const RECALL_QUESTIONS: readonly (RecallQuestion & { id: RecallQuestionId; startupId: StartupId })[] =
  STARTUPS.flatMap((s) => s.recall.map((q) => ({ ...q, startupId: s.id })));
