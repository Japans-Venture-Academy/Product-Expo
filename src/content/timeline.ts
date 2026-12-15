// The schedule for Tue 15 Dec 2026, Sakura Deeptech Shibuya (EXPO_CHANGES.md §1).
// Times match the expo site (jvastartupbootcamp.vercel.app/expo.html, 2026-12-10).

// Event day, venue time zone. Up next (dashboard) counts down to the next item on this day.
export const EVENT_DATE = "2026-12-15";
export const EVENT_TZ = "Asia/Tokyo";

// The admin's Host remote moves the phones' timeline along with the run of
// show (event_state.timeline_now). Each cue is one remote step; keep all six
// on some item (a test checks), whatever the titles say.
export type TimelineCue = "doors" | "opening" | "pitches" | "invest" | "networking" | "results";

export type TimelineItem = {
  time: string; // "HH:MM", local venue time
  title: string;
  description?: string;
  cue?: TimelineCue;
};

export const TIMELINE: readonly TimelineItem[] = [
  {
    time: "18:45",
    title: "Doors open",
    cue: "doors",
    description: "Check in at reception and find a seat. Join the fund with the event code and start Deal Screening.",
  },
  {
    time: "19:00",
    title: "Opening",
    cue: "opening",
    description: "Welcome and a quick intro to JVA, the venue and tonight's startups. Deal Screening is still open: the MC explains the game and the prizes.",
  },
  {
    time: "19:15",
    title: "Startup pitches",
    cue: "pitches",
    description: "Folio, Aeruba, CommuMate, WEARÉ and Cogita take the stage: a 3-minute pitch and 5 minutes of Q&A each. A short recall round after each team earns you extra capital.",
  },
  {
    time: "20:05",
    title: "Invest in startups",
    cue: "invest",
    description: "Term Sheet: invest your fund (¥1,000,000 plus your screening and recall bonus) while the judges pick their winner. Then a word on the booths and photobooth, and a speech from Shaha, a bootcamp alum.",
  },
  {
    time: "20:15",
    title: "Results & closing",
    cue: "results",
    description: "Judge Award, Audience Award and Shibuya Gov Award, then your Expo Wrapped. At 20:30 the closing and the group photo.",
  },
  {
    time: "21:00",
    title: "Networking & startup booths",
    cue: "networking",
    description: "Meet the founders, investors and guests, explore the booths and fill in the feedback form. Ends at 21:30.",
  },
];
