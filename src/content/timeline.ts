// The schedule for Tue 15 Dec 2026, Sakura Deeptech Shibuya (EXPO_CHANGES.md §1).

// Event day, venue time zone. Up next (dashboard) counts down to the next item on this day.
export const EVENT_DATE = "2026-12-15";
export const EVENT_TZ = "Asia/Tokyo";

export type TimelineItem = {
  time: string; // "HH:MM", local venue time
  title: string;
  description?: string;
};

export const TIMELINE: readonly TimelineItem[] = [
  {
    time: "18:45",
    title: "Doors open",
    description: "Check in at reception and find a seat. Join the fund with the event code and start Deal Screening.",
  },
  {
    time: "19:00",
    title: "Opening",
    description: "Deal Screening is still open. The MC explains the game and the prizes.",
  },
  {
    time: "19:15",
    title: "Startup pitches",
    description: "4 teams, each with a 3-minute pitch and 5 minutes of Q&A. A short recall round after each team earns you extra capital.",
  },
  {
    time: "20:00",
    title: "Invest in startups",
    description: "Term Sheet: invest your fund (¥1,000,000 plus your recall bonus).",
  },
  {
    time: "20:10",
    title: "Networking & startup booths",
    description: "Deal Screening answers are out. Visit the booth of your internship pick.",
  },
  {
    time: "20:50",
    title: "Results & closing",
    description: "Audience Award, your Investor Report, lucky draw, judges' award and group photo.",
  },
];
