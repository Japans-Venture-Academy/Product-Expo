"use client";

import Link from "next/link";

import { Card } from "@/components/ui";

import { DemoPage, HostControls, Tag } from "./_components/kit";

// DEMO ONLY: the start page of the feedback demo.

const TOUR: { href: string; title: string; what: string; tags: ("new" | "better" | "ok")[] }[] = [
  {
    href: "/demo/badge",
    title: "1. Your badge",
    what: "“I can help with” + “I'm looking for”, and switches for what your QR card shows.",
    tags: ["new", "ok"],
  },
  {
    href: "/demo/pitch",
    title: "2. Pitch",
    what: "One card per team with the same 6 parts. After each pitch: ⭐ Interested, a reason, a private note, a draft amount.",
    tags: ["new"],
  },
  {
    href: "/demo/invest",
    title: "3. Invest",
    what: "Drafts during the pitches, then one final round. Quick 25/50/75% buttons, type an amount, totals always on screen.",
    tags: ["better", "ok"],
  },
  {
    href: "/demo/people",
    title: "4. People",
    what: "Scan someone's card → Save connection + a private note. Your saved list stays on your phone.",
    tags: ["new"],
  },
  {
    href: "/demo/group",
    title: "5. Group",
    what: "Where to meet, when, for how long, and a small pod of 5 with openers made from what you share.",
    tags: ["better", "ok"],
  },
  {
    href: "/demo/results",
    title: "6. Exit Day",
    what: "Award rule written out, capital and backers side by side, “Most Backers”, what convinced the room, your portfolio.",
    tags: ["better", "ok"],
  },
  {
    href: "/demo/replay",
    title: "7. Expo Replay",
    what: "Your recap in 7 cards, private first. You choose what goes on the story image (amounts off by default).",
    tags: ["better"],
  },
];

const ALREADY = [
  "Invest moves in ¥50,000 steps and shows “Left to invest” (P0 #3).",
  "Per-team totals stay hidden while investing is open: phones only see “N people have invested” (P0 #4).",
  "The whole fund must be invested before the Invest button works (P0 #2, the current rule).",
  "/launchpad exists on this branch (the brief tested main, which doesn't have it).",
  "Dashboard “Up next” card: what's on now and what's next (§6).",
  "Expo Wrapped on Exit Day with a story image, QR card, Meet your match, internship pick.",
];

export default function DemoHub() {
  return (
    <DemoPage title="Feedback demo" subtitle="Try the product brief's ideas on top of the rocket branch. Nothing here reaches the server: it all stays on this phone.">
      <Card live>
        <p className="eyebrow text-amber-300">How to use it</p>
        <p className="mt-2 text-[15px] leading-relaxed text-white/85">
          The yellow strip at the bottom is the <b>host remote</b>. Press ▶ to move the evening forward (pitch → Q&amp;A → next team → final round →
          results) and see how each screen changes. Tap the strip for the full list and the rule switches.
        </p>
      </Card>

      <h2 className="mb-2 mt-6 text-xl">Try it in order</h2>
      <ul className="space-y-2.5">
        {TOUR.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="panel block p-3.5 active:translate-y-px">
              <span className="flex items-center justify-between gap-2">
                <span className="font-bold">{t.title}</span>
                <span aria-hidden="true" className="text-white/40">
                  ›
                </span>
              </span>
              <span className="mt-1 block text-sm leading-snug text-white/65">{t.what}</span>
              <span className="mt-2 flex flex-wrap gap-1.5">
                {t.tags.map((k) => (
                  <Tag key={k} kind={k} />
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mb-2 mt-7 text-xl">Already in the rocket branch</h2>
      <Card>
        <ul className="space-y-2 text-sm text-white/75">
          {ALREADY.map((a) => (
            <li key={a} className="flex gap-2">
              <span aria-hidden="true" className="text-emerald-400">
                ✓
              </span>
              {a}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          <Link href="/launchpad" className="font-medium text-jva-text underline underline-offset-4">
            Open the real app
          </Link>
        </p>
      </Card>

      <h2 className="mb-2 mt-7 text-xl">Host remote</h2>
      <Card>
        <HostControls />
      </Card>
    </DemoPage>
  );
}
