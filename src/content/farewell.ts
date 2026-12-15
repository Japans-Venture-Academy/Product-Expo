// The General's last word (2026-12-15): after the rocket's lift-off at the
// investing reveal (once the Wrapped card is closed), and whenever he is
// tapped after that. One line per tap; the last one gets the link buttons.
export const FAREWELL_LINES = [
  "Mission complete, cadet! Fine work tonight.",
  "Want to join the core JVA team? Applications open soon. Keep a lookout!",
  "Till then, stay in touch:",
];

// Where the buttons go. A link left empty ("") is not shown.
export const FAREWELL_LINKS: { label: string; href: string }[] = [
  { label: "Internship Board", href: "https://jvainternshipboard.com/jobs?utm_source=product_expo&utm_medium=event_app&utm_campaign=farewell" },
  { label: "Instagram", href: "https://www.instagram.com/japansventureacademy/" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/81844098/" },
  { label: "X", href: "https://x.com/jventureacademy" },
  // TODO: the organizers' feedback form link
  { label: "Feedback form", href: "" },
  // "Apply for the next cohort" on the expo site (jvaproductexpo, main.js applyUrl)
  { label: "Bootcamp waitlist", href: "https://forms.gle/dP11PFMVkdZBEiECA" },
];
