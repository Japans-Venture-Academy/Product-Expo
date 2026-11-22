// PLACEHOLDER: replace with the real event schedule.

export type TimelineItem = {
  time: string; // "HH:MM", local venue time
  title: string;
  description?: string;
};

export const TIMELINE: readonly TimelineItem[] = [
  { time: "13:00", title: "Doors open", description: "Scan the QR code and register." },
  { time: "13:30", title: "Opening and quiz", description: "Guess what each startup does." },
  { time: "14:00", title: "Startup pitches" },
  { time: "15:30", title: "Virtual investing", description: "Invest your ¥1,000,000." },
  { time: "16:00", title: "Results and Audience Award" },
  { time: "16:15", title: "Networking groups" },
  { time: "17:30", title: "Close" },
];
