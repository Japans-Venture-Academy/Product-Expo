import type { Sector } from "./sectors";

// The 5 teams of JVA's 8th cohort (Cogita added 2026-12-14). Names, team names, members and what each
// startup does come from the expo site (jvastartupbootcamp.vercel.app/expo.html,
// read 2026-12-10). DRAFT until the teams confirm: color, tag, hook, facts and
// the 2 decoys. The recall questions are drafts built only from the site; the
// Lab rewrites them from the final decks (due Sat 12 Dec, EXPO_CHANGES.md §5).
// On 2026-12-11 (EXPO_CHANGES.md §2 #10) the decks gave each startup a "Guess
// the number" screening question, decoys from the startup's own field (so that
// number's topic doesn't give the description away) and one recall question
// that replaces "How many people are on the team?" (Aeruba: the team name).
// Everything in this file is shipped to the browser, so it must never hold an
// answer:
// - the true Deal Screening option indexes live in answers.server.ts (ANSWERS,
//   NUMBER_ANSWERS);
// - the correct recall option lives in answers.server.ts (RECALL_ANSWERS).
// `hook` and `facts` are shown only once investing opens, but they are in the
// page bundle all night: don't restate the true Deal Screening description in them.

export type RecallQuestion = {
  id: string; // unique across all startups, e.g. "aeruba-q1"
  question: string;
  options: readonly [string, string, string];
};

// Deal Screening "Guess the number" (2026-12-11): a number from the startup's
// deck that you can only guess before the pitch; the team shows it on stage.
export type NumberQuestion = {
  id: string; // unique across all questions, e.g. "aeruba-n"
  lens: string; // the investor's angle, e.g. "Market size"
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
  number: NumberQuestion; // Deal Screening: guess the number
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
      "A dating app that matches you by music taste and plans your first date",
      "A dating app where you meet someone real nearby within 15 minutes, no swiping",
      "A speed-dating night organiser that books bars for singles' events",
    ],
    number: {
      id: "aeruba-n",
      lens: "Trend",
      question: "What share of couples who married recently in Japan met online?",
      options: ["5%", "20%", "45%"],
    },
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
        question: "Where does Aeruba plan to launch first?",
        options: ["Tokyo, Osaka and Fukuoka together", "All 23 wards of Tokyo at once", "One neighbourhood: Shibuya"],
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
      "A ride service that drives elders to hospital appointments",
      "A meal-delivery service for elders who live alone",
      "An online village hall where elders meet and talk with each other",
    ],
    number: {
      id: "commumate-n",
      lens: "Problem size",
      question: "Out of 100 older people in Japan, how many never join their town's community gathering?",
      options: ["43", "73", "93"],
    },
    recall: [
      {
        id: "commumate-q1",
        question: "Who is CommuMate for?",
        options: ["Elders at risk of feeling isolated", "Commuters who drive to work", "New parents in Tokyo"],
      },
      {
        id: "commumate-q2",
        question: "What is CommuMate asking for tonight?",
        options: ["¥5 million in seed funding", "One city to try it for four weeks", "10,000 people to download the app"],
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
      "Short company projects that give international students real work experience",
      "A job board that translates Japanese job ads for international students",
      "A mock-interview coach that prepares international students for Japanese job interviews",
    ],
    number: {
      id: "folio-n",
      lens: "Market size",
      question: "About how many international students live in Japan?",
      options: ["40,000", "400,000", "4 million"],
    },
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
        question: "Folio has a free plan. What does its paid plan cost?",
        options: ["¥799 a month", "¥1,980 a month", "¥4,980 a month"],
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
    number: {
      id: "weare-n",
      lens: "Market shape",
      question: "How much of the clothing bought in Japan is still bought in shops, not online?",
      options: ["About a quarter", "About half", "Three quarters or more"],
    },
    recall: [
      {
        id: "weare-q1",
        question: "What can you do with a look on WEARÉ before it's yours?",
        options: ["See it on yourself", "Rent it for one night", "Get it tailored"],
      },
      {
        id: "weare-q2",
        question: "How many paying subscribers does WEARÉ aim for by the end of its first year?",
        options: ["25", "250", "25,000"],
      },
      {
        id: "weare-q3",
        question: "What is the WEARÉ team called?",
        options: ["Kohkis", "Beauty Power", "Random Koreans"],
      },
    ],
  },
  // Cogita, the 5th team (added 2026-12-14). PLACEHOLDER: everything below
  // except the name is a stand-in until the team sends its details (what it
  // does, team, number question, recall questions). Answers and brief too.
  {
    id: "cogita",
    name: "Cogita",
    color: "#34d399",
    tag: "TBC",
    sectors: ["AI"],
    hook: "Details coming soon",
    facts: ["Team and members to be confirmed", "Who it's for: to be confirmed", "More at the pitch tonight"],
    quizOptions: [
      "Cogita description, option A (to be confirmed)",
      "Cogita description, option B (to be confirmed)",
      "Cogita description, option C (to be confirmed)",
    ],
    number: {
      id: "cogita-n",
      lens: "TBC",
      question: "Cogita's number question (to be confirmed)",
      options: ["Option A", "Option B", "Option C"],
    },
    recall: [
      {
        id: "cogita-q1",
        question: "Cogita recall question 1 (to be confirmed)",
        options: ["Option A", "Option B", "Option C"],
      },
      {
        id: "cogita-q2",
        question: "Cogita recall question 2 (to be confirmed)",
        options: ["Option A", "Option B", "Option C"],
      },
      {
        id: "cogita-q3",
        question: "Cogita recall question 3 (to be confirmed)",
        options: ["Option A", "Option B", "Option C"],
      },
    ],
  },
] as const satisfies readonly Startup[];

export type StartupId = (typeof STARTUPS)[number]["id"];
export type RecallQuestionId = (typeof STARTUPS)[number]["recall"][number]["id"];
export type NumberQuestionId = (typeof STARTUPS)[number]["number"]["id"];

// Every Deal Screening question id, in page order: each startup's description
// pick (its id is the startup id) and then its "Guess the number" question.
// The guesses table keeps them in its startup_id column.
export const SCREENING_IDS: readonly string[] = STARTUPS.flatMap((s) => [s.id, s.number.id]);

// Every recall question with the startup it belongs to, for lookups by id.
export const RECALL_QUESTIONS: readonly (RecallQuestion & { id: RecallQuestionId; startupId: StartupId })[] =
  STARTUPS.flatMap((s) => s.recall.map((q) => ({ ...q, startupId: s.id })));
