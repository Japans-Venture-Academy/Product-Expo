"use client";

import { useState, type CSSProperties } from "react";

import { buttonClass, Card, Notice } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { formatYen } from "@/lib/constants";

import { Chip, DemoPage, Tag, WaitingBox } from "../_components/kit";
import { PEOPLE } from "../_lib/data";
import { investorStyle, myPortfolio, pct } from "../_lib/recap";
import { useDemo } from "../_lib/store";

// DEMO ONLY: "Expo Replay": the existing Expo Wrapped, reshaped into the
// brief's 7 story cards (§5). Private first; you pick what goes on the image.

type StoryCard = { id: string; kicker: string; big: string; line: string; color: string };

export default function DemoReplay() {
  const { state, phase, budget } = useDemo();
  const [share, setShare] = useState({ amounts: false, style: true, connections: true });
  const [saved, setSaved] = useState(false);

  if (!phase.revealed) {
    return (
      <DemoPage title="Expo Replay">
        <WaitingBox title="Your replay unlocks at the reveal">Press ▶ on the host remote until “Results revealed”.</WaitingBox>
      </DemoPage>
    );
  }

  const mine = myPortfolio(state);
  const top = mine.rows[0];
  const style = investorStyle(
    STARTUPS.map((s) => state.submitted?.[s.id] ?? 0),
    budget,
  );
  const saves = state.saved.map((s) => ({ ...s, person: PEOPLE.find((p) => p.id === s.personId) }));
  const firstSave = saves.find((s) => s.person);
  const reasonsGiven = [...new Set(mine.rows.flatMap((r) => r.reasons))];
  const lastQuestion = state.questions.at(-1);

  const cards: StoryCard[] = [
    {
      id: "portfolio",
      kicker: "Your portfolio",
      big: `${mine.rows.length} startup${mine.rows.length === 1 ? "" : "s"}`,
      line: mine.rows.length ? mine.rows.map((r) => `${r.startup.name} ${pct(r.amount, budget)}%`).join(" · ") : "You kept your fund tonight.",
      color: "#ff1a1a",
    },
    {
      id: "bet",
      kicker: "Biggest bet",
      big: top ? top.startup.name : "—",
      line: top ? `${formatYen(top.amount)}, ${pct(top.amount, budget)}% of your fund.` : "No bet this time.",
      color: top?.startup.color ?? "#a46bff",
    },
    { id: "style", kicker: "Investor style", big: style.name, line: style.why, color: "#2ecc71" },
    { id: "quiz", kicker: "Deal Screening", big: "11/16", line: "You spotted CommuMate: an online village hall for elders. (pretend score)", color: "#a46bff" },
    {
      id: "voice",
      kicker: "Your voice",
      big: lastQuestion ? `${state.questions.length} question${state.questions.length === 1 ? "" : "s"}` : reasonsGiven.length ? `${reasonsGiven.length} reason${reasonsGiven.length === 1 ? "" : "s"}` : "Quiet night",
      line: lastQuestion
        ? `You asked: “${lastQuestion.body}”`
        : reasonsGiven.length
          ? `You told founders why: ${reasonsGiven.join(", ")}.`
          : "Next time, ask a founder something during Q&A.",
      color: "#ff4d6d",
    },
    {
      id: "connections",
      kicker: "Connections",
      big: `${state.saved.length} saved`,
      line: state.saved.length ? `Blue group · ${saves.map((s) => s.person?.name.split(" ")[0]).filter(Boolean).join(", ")}` : "Blue group. Scan a card next time to save someone.",
      color: "#3fa9ff",
    },
    {
      id: "next",
      kicker: "Next step",
      big: "Follow up",
      line: firstSave?.person
        ? `Message ${firstSave.person.name.split(" ")[0]}${firstSave.note ? ` about: ${firstSave.note}` : "."}`
        : top
          ? `Tell the ${top.startup.name} founders why you backed them.`
          : "Say hi to a founder before you leave.",
      color: "#ff9f1c",
    },
  ];

  return (
    <DemoPage title="Expo Replay" subtitle="Only you see this page. Nothing leaves your phone unless you save the story image.">
      <p className="mb-3 flex flex-wrap gap-1.5">
        <Tag kind="better" />
      </p>

      <ol className="px-wrap -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3" aria-label="Your night in 7 cards">
        {cards.map((c, i) => (
          <li key={c.id} className="px-wrap-card" style={{ "--c": c.color } as CSSProperties}>
            <p className="eyebrow">
              {i + 1}/7 · {c.kicker}
            </p>
            <p className={`px-wrap-big ${c.big.length > 6 ? "px-wrap-big-sm" : ""}`}>{c.big}</p>
            <p className="px-wrap-line">{c.line}</p>
            {i === 0 && (
              <p className="px-wrap-hint" aria-hidden="true">
                Swipe ›
              </p>
            )}
          </li>
        ))}
      </ol>

      <Card>
        <h2 className="text-lg">Share a story card</h2>
        <p className="mt-1 text-sm text-white/55">Pick what goes on the image. Amounts and contacts are off unless you turn them on.</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Chip small on={share.style} onClick={() => setShare({ ...share, style: !share.style })}>
            Investor style
          </Chip>
          <Chip small on={share.amounts} onClick={() => setShare({ ...share, amounts: !share.amounts })}>
            My amounts
          </Chip>
          <Chip small on={share.connections} onClick={() => setShare({ ...share, connections: !share.connections })}>
            Connections count
          </Chip>
        </div>

        {/* a 9:16 preview of the image (the real one is drawn on a canvas, like Expo Wrapped) */}
        <div className="mx-auto mt-4 flex aspect-[9/16] w-[220px] flex-col justify-between border-2 border-white/15 bg-[#0d0b18] p-4">
          <div className="flex items-center justify-between">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/jva-logo-white.png" alt="" width={28} height={23} />
            <span className="font-[family-name:var(--font-label)] text-[8px] uppercase text-white/50">Product Expo 2026</span>
          </div>
          <div>
            <p className="font-[family-name:var(--font-label)] text-[9px] uppercase text-jva-text">My Expo Replay</p>
            {share.style && <p className="px-title mt-1 text-[22px] leading-none">{style.name}</p>}
            <ul className="mt-3 space-y-1 text-[11px] text-white/80">
              {mine.rows.map((r) => (
                <li key={r.startup.id} className="flex justify-between gap-2">
                  <span style={{ color: r.startup.color }}>{r.startup.name}</span>
                  {share.amounts && <span className="tabular-nums">{formatYen(r.amount)}</span>}
                </li>
              ))}
            </ul>
            {share.connections && <p className="mt-3 text-[11px] text-white/60">{state.saved.length} new connection{state.saved.length === 1 ? "" : "s"}</p>}
          </div>
          <p className="font-[family-name:var(--font-label)] text-[8px] uppercase text-white/40">Japan&apos;s Venture Academy</p>
        </div>

        <button type="button" className={`${buttonClass} mt-4`} onClick={() => setSaved(true)}>
          Save image
        </button>
        {saved && (
          <div className="mt-3 [&>p]:mb-0">
            <Notice>Demo: the real app saves a PNG here (Exit Day&apos;s Expo Wrapped already does this).</Notice>
          </div>
        )}
      </Card>
    </DemoPage>
  );
}
