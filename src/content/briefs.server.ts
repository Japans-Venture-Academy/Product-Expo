import "server-only";

import type { Brief } from "@/lib/brief";

import type { StartupId } from "./startups";

// The investment brief of each startup (approved 2026-12-11, EXPO_CHANGES.md
// §2 #10), written from the teams' decks and posters of 2026-12-11. DRAFT until
// the teams confirm, above all CommuMate's customer and milestone, Folio's
// milestone and WEARÉ's ask.
// Server-only on purpose: Problem and Solution say what each startup does (the
// Deal Screening answer) and some lines answer recall questions. getBriefs()
// sends them only when briefsAvailable() allows it.
// `Record<StartupId, Brief>` makes tsc fail if a startup has no brief.
export const BRIEFS: Record<StartupId, Brief> = {
  aeruba: {
    problem: "On dating apps, awkward chat gets in the way, and a match doesn't mean a date.",
    solution: "Go \"Open\" nearby. She sends a Wave; once he accepts, both get the same public meetup spot, within 15 minutes.",
    customer: "Single people in their 20s in Tokyo who like going out. Women use it free; men pay for extras.",
    evidence:
      "1.71M never-married Tokyo residents aged 20–29 (2025 census). 20% of recent newlyweds met online, up from 11% in 2021. Working demo; the pains are still hypotheses.",
    ask: "Advice on the pilot: when and where to run it, and which safety checks come first.",
    milestone: "A free pilot in Shibuya: count meetups and who comes back in week two.",
    openQuestion: "Will enough people be \"Open\" in the same place at the same time?",
  },
  commumate: {
    problem: "Older people skip their town's gathering, but they still answer the phone.",
    solution:
      "集会所 Shūkaisho: pick a time once. At that time the phone rings: press 出る and you're face to face with up to 3 neighbours. No link, no meeting ID.",
    customer: "Older people who stay home, and the cities that run local gatherings for them.",
    evidence: "93 in 100 never join (MHLW care-prevention survey FY2024: 6.9% take part). Working demo you can try now.",
    ask: "One city for a pilot: 4–8 people, four weeks, this winter.",
    milestone: "Finish that four-week pilot and see who keeps picking up.",
    openQuestion: "Who pays: the city, families, or the users themselves?",
  },
  folio: {
    problem: "International students want to work in Japan but have no experience to show, and companies can't see their ability.",
    solution: "Short, paid projects with Japanese startups and SMEs, matched to each student's CV. A finished project becomes a client-verified entry.",
    customer: "International students in Japan: free, or ¥799 a month for Pro. Companies post the projects.",
    evidence: "408,069 international students in Japan; 54% want to work here (JASSO). Working web and phone app; pilot program open now.",
    ask: "Students who want real project work, and companies ready to share a challenge.",
    milestone: "Run the first pilot projects with partner companies.",
    openQuestion: "Will enough companies post paid projects for students with no Japanese work history?",
  },
  weare: {
    problem: "Shopping online, you can't tell if clothes will look good on you, and wrong orders cost money.",
    solution: "Upload a photo, pick a style, and AI shows full outfits on you, with prices across Japanese stores.",
    customer: "University students in Japan who shop for clothes online. ¥980 a month.",
    evidence:
      "10 of 18 students surveyed lost money on bad-fit orders in six months; 16 of 18 picked a paid plan (median ¥980). First version built in three months.",
    ask: "Try it tonight and join the university beta.",
    milestone: "University beta in early 2027; 250 paying subscribers by the end of 2027.",
    openQuestion: "Will students pay ¥980 a month when Google's try-on is free?",
  },
  // From Cogita's deck of 2026-12-14 (added that day); DRAFT until the team confirms.
  cogita: {
    problem:
      "Bright kids at international schools give up on math: gaps from moving schools, math in a second language, and the belief they're \"not a math person\".",
    solution:
      "A free diagnostic finds why the child is stuck. Then each lesson carries the math through what they love (football becomes ratios), with hints, not answers.",
    customer: "Families of Grade 5–7 international-school students in Japan. ¥3,980 a month, less than one private tutoring lesson.",
    evidence:
      "7.6M students at international schools worldwide (ISC Research). Across the OECD, 65% of students worry about poor marks in math (PISA 2022). No product or pilot yet: the roadmap starts with 20 parent interviews.",
    ask: "A technical cofounder, a math teacher advisor, and families and educators who want to help.",
    milestone: "A pilot with 20–30 learners, then 10–15 paying families in the first year.",
    openQuestion: "Will parents pay ¥3,980 a month when ChatGPT explains math for free?",
  },
};
