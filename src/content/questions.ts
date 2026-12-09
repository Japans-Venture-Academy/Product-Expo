import type { GoalId } from "./goals";
import type { Sector } from "./sectors";
import type { Role } from "./starters";

// PLACEHOLDER: questions shown when a registered attendee scans someone's QR
// card (the /card page). src/lib/questions.ts picks 3 to 5 of these for each
// person, based on their profile, so every person gets their own set.
//
// Placeholders filled in from the scanned person's profile:
//   {org}   their school or company   (only in ORG_QUESTIONS)
//   {startup} the startup they pitch  (only in STARTUP_QUESTIONS)
//   {sector} one of their interests   (only in SHARED_SECTOR_QUESTIONS)
//
// Record<Sector, …>, Record<GoalId, …> and Record<Role, …> make tsc fail if a
// sector, goal or role has no questions. Give each list at least one entry.

// Asked about the person's one-line intro, quoted on the page above.
export const INTRO_QUESTIONS: readonly string[] = [
  "Your intro caught my eye. What's the story behind it?",
  "What would you add to your intro if you had another 100 characters?",
  "Which part of your intro do people ask you about the most?",
];

// For founders pitching today.
export const STARTUP_QUESTIONS: readonly string[] = [
  "What was the hardest moment building {startup} so far?",
  "Who was the first real customer of {startup}, and how did you find them?",
  "What's one thing about {startup} you didn't get to say in the pitch?",
  "If {startup} wins today, what's the very next thing you'll do?",
];

// Used when you and the scanned person share an interest.
export const SHARED_SECTOR_QUESTIONS: readonly string[] = [
  "We're both into {sector}. What got you interested in it?",
  "We both picked {sector}. Which company in it do you admire most?",
  "We share {sector}. What's one idea in it you'd build tomorrow?",
];

export const SECTOR_QUESTIONS: Record<Sector, readonly string[]> = {
  AI: [
    "Which AI tool has changed how you work the most?",
    "What's one job you think AI will never do well?",
    "What would you build with a free year of AI compute?",
  ],
  Fintech: [
    "Which money app could you not live without?",
    "What part of banking still feels stuck in the past to you?",
    "Would you ever trust a startup with your savings? Why or why not?",
  ],
  Healthtech: [
    "What health problem do you wish someone would finally fix?",
    "Would you share your health data with an app if it helped you? Where's the line?",
    "What's one thing that would make seeing a doctor easier?",
  ],
  Edtech: [
    "What's the best thing you learned outside a classroom?",
    "If you could redesign one school subject, which would it be?",
    "How do you usually teach yourself something new?",
  ],
  Climate: [
    "Which climate solution are you most optimistic about?",
    "What's a climate startup idea you think is underrated?",
    "What's one change you've made that actually stuck?",
  ],
  Consumer: [
    "What's the last product you bought that genuinely surprised you?",
    "Which brand do you think understands its customers best?",
    "What everyday annoyance deserves a better product?",
  ],
  SaaS: [
    "Which work tool do you secretly love?",
    "What's a boring business problem you'd happily solve?",
    "What would make you switch away from a tool you use every day?",
  ],
  Hardware: [
    "What's a gadget you'd pay for if it existed?",
    "What do you think is the hardest part of building something physical?",
    "Which device do you own that you'd redesign first?",
  ],
};

export const GOAL_QUESTIONS: Record<GoalId, readonly string[]> = {
  internship: [
    "What kind of team would be your dream internship?",
    "What do you want to learn most from your next internship?",
  ],
  startups: [
    "Which startup here today would you most like to join?",
    "What makes a startup stand out to you in the first minute?",
  ],
  invest: [
    "What do you look for before you invest in a team?",
    "Where did you put most of your virtual yen today, and why?",
  ],
  hire: [
    "What kind of person are you hoping to hire?",
    "What's one skill you think is underrated when hiring?",
  ],
  cofounder: [
    "What skill are you hoping a co-founder would bring?",
    "What's a deal-breaker for you in a co-founder?",
  ],
  explore: [
    "What's been the most surprising thing today so far?",
    "What made you decide to come today?",
  ],
};

export const ORG_QUESTIONS: readonly string[] = [
  "What's one thing people get wrong about {org}?",
  "What's the best part of being at {org}?",
];

export const ROLE_QUESTIONS: Record<Role, readonly string[]> = {
  founder: ["What's the biggest thing you learned in the bootcamp?", "What would you tell yourself on day one of the bootcamp?"],
  student: ["If you started a company tomorrow, what would it be?", "What are you studying, and would you change it?"],
  investor: ["What made you invest in your first startup?", "What's a pitch mistake you see all the time?"],
};

// Last resort, so everyone gets at least three questions.
export const GENERAL_QUESTIONS: readonly string[] = [
  "Which pitch today surprised you the most?",
  "What's something you're excited about this year?",
  "Who's someone here you think I should meet?",
];
