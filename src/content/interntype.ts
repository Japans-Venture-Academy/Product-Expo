// "Intern Decode": the intern-type quiz on the Internship Board page (/internships).
// Ported from JVA's standalone quiz (github.com/dearhoangminhtuan-web/jvambti, index.html),
// English only. Everything here ships to the browser; nothing is secret.
//
// Scoring (src/lib/interntype.ts): each answer is 1 (strongly agree) … 4 (neutral)
// … 7 (strongly disagree). Agreeing gives (4 − answer) points to every type in
// `agree`; disagreeing gives (answer − 4) points to every type in `disagree`.

// Where the result sends people. The jobs page, tagged so JVA can see the
// visits came from the expo app.
export const INTERNSHIP_BOARD_URL =
  "https://jvainternshipboard.com/jobs?utm_source=product_expo&utm_medium=event_app&utm_campaign=intern_type";

export const ARCHETYPE_IDS = ["catalyst", "architect", "hustler", "glue", "explorer", "builder", "strategist"] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];

export type InternStatement = {
  text: string;
  agree: readonly ArchetypeId[];
  disagree: readonly ArchetypeId[];
};

export const STATEMENTS: readonly InternStatement[] = [
  {
    text: "When given unclear instructions, you prefer to start a rough draft right away instead of waiting for a complete plan.",
    agree: ["catalyst", "builder", "hustler"],
    disagree: ["architect", "strategist", "explorer"],
  },
  {
    text: "You would gladly stop your own focused work to help a teammate finish a difficult task.",
    agree: ["glue", "catalyst"],
    disagree: ["explorer", "architect", "builder"],
  },
  {
    text: "If a project has no budget, you prefer finding creative free solutions over asking management for money.",
    agree: ["hustler", "builder"],
    disagree: ["architect", "strategist"],
  },
  {
    text: "While researching, you often spend extra time exploring interesting topics that are not strictly related to the main task.",
    agree: ["explorer", "architect"],
    disagree: ["hustler", "builder", "catalyst"],
  },
  {
    text: "You prefer to send regular progress updates rather than working quietly and showing the final result at the end.",
    agree: ["glue", "catalyst", "strategist"],
    disagree: ["builder", "explorer", "architect"],
  },
  {
    text: "If you spot a major problem, you would speak up about it openly in a meeting rather than messaging the manager privately.",
    agree: ["catalyst", "hustler"],
    disagree: ["glue", "architect"],
  },
  {
    text: "After finishing your work, you actively look for processes to improve across the company, even if nobody asked you to.",
    agree: ["hustler", "strategist", "builder"],
    disagree: ["glue", "architect"],
  },
  {
    text: "When forced to make a quick decision, you trust your intuition and experience more than stopping to analyze data.",
    agree: ["catalyst", "hustler"],
    disagree: ["architect", "strategist", "explorer"],
  },
  {
    text: "You always ask “why” things are done a certain way, even if changing the system slows down the team's current work.",
    agree: ["architect", "strategist", "explorer"],
    disagree: ["builder", "hustler", "catalyst"],
  },
  {
    text: "You feel more excited about planning a long-term strategy than completing a short-term task by the end of the week.",
    agree: ["strategist", "architect"],
    disagree: ["builder", "catalyst", "hustler"],
  },
];

export type Archetype = {
  id: ArchetypeId;
  name: string;
  emoji: string;
  color: string; // the card's colour, from the app's palette
  code: string;
  tagline: string;
  superpower: string;
  fits: readonly [string, string];
  strengths: readonly string[];
  blindSpots: readonly string[];
  // A company on the JVA Internship Board that suits this type.
  match: { company: string; industry: string; description: string; role: string };
  // "You're in good company"
  company: readonly { name: string; why: string }[];
};

export const ARCHETYPES: Record<ArchetypeId, Archetype> = {
  catalyst: {
    id: "catalyst",
    name: "The Catalyst",
    emoji: "🔥",
    color: "#ff5a3a",
    code: "FAST · BOLD · LOUD",
    tagline: "You make things happen. Where others see obstacles, you see the first step.",
    superpower: "Momentum",
    fits: ["Seed-stage", "Growth roles"],
    strengths: ["Creates momentum and inspiring energy", "Gets teams excited about the mission", "Thrives in ambiguity"],
    blindSpots: ["May skip important details", "Can overwhelm quieter teammates", "Restless without novelty"],
    match: {
      company: "GlobalDeal",
      industry: "AI / Marketing",
      description: "Building AI agents for go-to-market strategies for startups and SMBs.",
      role: "Growth Marketing Explorer",
    },
    company: [
      { name: "Elon Musk", why: "Launches rockets and AI companies at the same time." },
      { name: "Richard Branson", why: "Built 400+ companies by moving fast." },
      { name: "Gary Vaynerchuk", why: "Turned a blog into a media empire through pure momentum." },
    ],
  },
  architect: {
    id: "architect",
    name: "The Architect",
    emoji: "🏗️",
    color: "#3fa9ff",
    code: "SYSTEM · DEEP · PRECISE",
    tagline: "You design the thing behind the thing. People rely on your structural thinking.",
    superpower: "System design",
    fits: ["Technical", "B2B SaaS"],
    strengths: ["Builds durable systems", "Anticipates edge cases", "Makes complex things elegant"],
    blindSpots: ["Can over-engineer early", "May struggle with vague requirements", "Risk of analysis paralysis"],
    match: {
      company: "Jurin.AI",
      industry: "Enterprise AI",
      description: "Building AI agents to automate business communications and workflows.",
      role: "Engineering / Operations Intern",
    },
    company: [
      { name: "Jeff Bezos", why: "Designed Amazon's flywheel and AWS infrastructure." },
      { name: "Ray Dalio", why: "Codified investing principles into a repeatable machine." },
      { name: "Satya Nadella", why: "Rebuilt Microsoft's core culture and cloud strategy." },
    ],
  },
  hustler: {
    id: "hustler",
    name: "The Hustler",
    emoji: "🎲",
    color: "#ffd84a",
    code: "SCRAPPY · OWN · FAST",
    tagline: "Give you ¥0 and a deadline and you'll come back with results.",
    superpower: "Resourcefulness",
    fits: ["Early-stage", "Ops & growth"],
    strengths: ["Solves problems under constraints", "Resourceful and adaptable", "Gets results with zero budget"],
    blindSpots: ["Might cut corners on quality", "Can burn out quickly", "Sometimes lacks direction"],
    match: {
      company: "Reiwa Pharmaceuticals",
      industry: "Consumer Health",
      description: "Fast-growing startup developing anti-flush products entirely in-house.",
      role: "Marketing Intern",
    },
    company: [
      { name: "Mark Zuckerberg", why: "Built Facebook in a dorm room and scaled it aggressively." },
      { name: "Sara Blakely", why: "Built Spanx with $5k and zero fashion experience." },
      { name: "Steve Jobs", why: "Sold blue boxes and hustled before Apple had a real product." },
    ],
  },
  glue: {
    id: "glue",
    name: "The Glue",
    emoji: "🧩",
    color: "#2ecc71",
    code: "TEAM · COMMS · OWN",
    tagline: "You hold the team together. People trust you to make the culture work.",
    superpower: "Trust & empathy",
    fits: ["Ops roles", "Community"],
    strengths: ["Builds trust across teams", "Creates culture and belonging", "Makes everyone feel valued"],
    blindSpots: ["May avoid hard decisions to keep the peace", "Can neglect their own growth", "Over-focuses on harmony"],
    match: {
      company: "Nagareyama L.E.A.D.",
      industry: "EdTech / Community",
      description: "Teaching children critical thinking and teamwork through hands-on entrepreneurship.",
      role: "Content Creator / Process Intern",
    },
    company: [
      { name: "Howard Schultz", why: "Made Starbucks about belonging: culture was the product." },
      { name: "Indra Nooyi", why: "Led PepsiCo by putting her people and empathy first." },
      { name: "Tony Hsieh", why: "Built Zappos on company culture and happiness." },
    ],
  },
  explorer: {
    id: "explorer",
    name: "The Explorer",
    emoji: "🔭",
    color: "#a46bff",
    code: "CURIOUS · TECH · DEEP",
    tagline: "You connect dots no one thought to connect. You find answers fast.",
    superpower: "Insight",
    fits: ["Research", "AI-adjacent"],
    strengths: ["Spots non-obvious patterns", "Learns rapidly", "Asks the right questions first"],
    blindSpots: ["Can get lost in research", "May struggle to execute", "Might over-complicate simple problems"],
    match: {
      company: "SORA Technology",
      industry: "Global Health & Drone Tech",
      description: "Using drones and AI to build disaster- and epidemic-resilient societies.",
      role: "Project Management / Business Dev",
    },
    company: [
      { name: "Sam Altman", why: "Researches emerging tech to bet on inflection points." },
      { name: "Bill Gates", why: "Uses “Think Weeks” alone to find invisible patterns." },
      { name: "Naval Ravikant", why: "Connects ideas across philosophy, technology and wealth." },
    ],
  },
  builder: {
    id: "builder",
    name: "The Builder",
    emoji: "⚙️",
    color: "#ff9f1c",
    code: "TECH · ACTION · SCRAP",
    tagline: "You ship. Others talk about building; you already pushed to main.",
    superpower: "Execution",
    fits: ["Engineering", "MVP roles"],
    strengths: ["Ships working code", "Moves fast without cutting corners", "Turns ideas into reality"],
    blindSpots: ["May lack strategic vision", "Can miss the bigger picture", "Might build the wrong thing fast"],
    match: {
      company: "Jinomi",
      industry: "CleanTech / IoT",
      description: "Building a sustainable future with smart waste solutions.",
      role: "Web & Gamification Intern",
    },
    company: [
      { name: "Linus Torvalds", why: "Shipped Linux by building until the world ran on it." },
      { name: "Jack Dorsey", why: "Prototyped Twitter in two weeks from a sketchbook." },
      { name: "Patrick Collison", why: "Coded in his teens, long before writing a pitch deck." },
    ],
  },
  strategist: {
    id: "strategist",
    name: "The Strategist",
    emoji: "♟️",
    color: "#5ee6e6",
    code: "STRAT · FIRST · OWN",
    tagline: "You see the move before it's a move. You play the long game.",
    superpower: "Clarity",
    fits: ["Strategy", "VC internships"],
    strengths: ["Sees 3 moves ahead", "Balances long-term vision with today's needs", "Builds moats"],
    blindSpots: ["Can be slow to react to change", "May overthink simple problems", "High standards can slow teams"],
    match: {
      company: "I&N Recruitment",
      industry: "HR Tech / VC & PE",
      description: "Connecting bilingual talent with VC/PE investors and startups.",
      role: "Marketing / Creative Intern",
    },
    company: [
      { name: "Warren Buffett", why: "Plays a decades-long game based on fundamental principles." },
      { name: "Reed Hastings", why: "Pivoted Netflix from DVDs to streaming years early." },
      { name: "Jensen Huang", why: "Bet Nvidia on AI and GPUs a decade before the market caught up." },
    ],
  },
};
