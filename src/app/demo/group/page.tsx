"use client";

import { Card } from "@/components/ui";

import { DemoPage, Pills, Tag, WaitingBox } from "../_components/kit";
import { PEOPLE } from "../_lib/data";
import { useDemo } from "../_lib/store";

// DEMO ONLY: the networking group turned into a real meeting: where, when,
// how long, a small pod, and openers built from what people share (brief §4).
// Note: groups are switched off for the night today (CLAUDE.md §2.8).

const POD = ["yui", "haruto", "sara", "daniel"];
const BLUE = "#3b82f6";

export default function DemoGroup() {
  const { state, phase } = useDemo();
  const me = state.profile;
  const pod = PEOPLE.filter((p) => POD.includes(p.id));

  if (!phase.groupsOut) {
    return (
      <DemoPage title="Your group">
        <p className="mb-3 flex flex-wrap gap-1.5">
          <Tag kind="better" />
          <Tag kind="ok" />
        </p>
        <WaitingBox title="Groups are revealed when investing closes">Press ▶ on the host remote until “Investing closed · networking”.</WaitingBox>
        <p className="text-sm leading-relaxed text-white/50">
          Groups are switched off for the night today (decided earlier). This page shows what they could look like if the organizers turn them back on.
        </p>
      </DemoPage>
    );
  }

  // Openers from what you share with your pod.
  const openers: string[] = [];
  const shared = pod
    .map((p) => ({ p, common: p.sectors.filter((s) => me.sectors.includes(s)) }))
    .sort((a, b) => b.common.length - a.common.length)[0];
  if (shared && shared.common.length > 0)
    openers.push(`You and ${shared.p.name.split(" ")[0]} both like ${shared.common.slice(0, 2).join(" and ")}: ask which team tonight they'd back, and why.`);
  const helper = pod.find((p) => p.helpWith.some((h) => me.lookingFor.includes(h)));
  if (helper) {
    const what = helper.helpWith.find((h) => me.lookingFor.includes(h));
    openers.push(`${helper.name.split(" ")[0]} can help with ${what}, which you're looking for. Ask how they got into it.`);
  }
  const needsMe = pod.find((p) => p.lookingFor.some((l) => me.helpWith.includes(l)));
  if (needsMe) {
    const what = needsMe.lookingFor.find((l) => me.helpWith.includes(l));
    openers.push(`${needsMe.name.split(" ")[0]} is looking for ${what}, and you can help: offer a 5-minute chat.`);
  }
  if (openers.length === 0) openers.push("Ask everyone: which pitch tonight surprised you most?");

  return (
    <DemoPage title="Your group">
      <p className="mb-3 flex flex-wrap gap-1.5">
        <Tag kind="better" />
        <Tag kind="ok" />
      </p>
      <div className="rise relative mb-4 overflow-hidden border-2 border-white/15 p-6 text-center" style={{ backgroundColor: BLUE }}>
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/10 to-black/45" />
        <div className="relative">
          <p className="text-sm font-medium opacity-90">You&apos;re in the</p>
          <p className="px-title mt-1 text-5xl">Blue group</p>
          <p className="mt-2 text-sm font-medium">20 people · you&apos;re in Pod 2 (5 people)</p>
        </div>
      </div>

      <Card live>
        <dl className="space-y-3">
          <div>
            <dt className="eyebrow">Where</dt>
            <dd className="mt-0.5 text-[15px] font-bold">The table with the BLUE sign, left of the stage</dd>
          </div>
          <div>
            <dt className="eyebrow">When</dt>
            <dd className="mt-0.5 text-[15px]">
              <b>20:10</b> for 15 minutes. Then the host calls “switch” and you meet Pod 3.
            </dd>
          </div>
        </dl>
      </Card>

      <Card>
        <h2 className="text-lg">Start with</h2>
        <ul className="mt-2 space-y-2.5 text-[15px] leading-snug text-white/85">
          {openers.slice(0, 2).map((o) => (
            <li key={o} className="flex gap-2.5">
              <span aria-hidden="true" className="text-jva-text">
                →
              </span>
              {o}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="text-lg">Your pod</h2>
        <ul className="mt-1 divide-y divide-white/[0.07]">
          {pod.map((p) => (
            <li key={p.id} className="py-3">
              <p className="font-bold">
                {p.name} <span className="text-sm font-normal capitalize text-white/50">· {p.role}</span>
              </p>
              <div className="mt-1.5 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="eyebrow w-14 text-[9px] text-emerald-300">Helps</span>
                  <Pills items={p.helpWith} tone="help" />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="eyebrow w-14 text-[9px] text-amber-300">Wants</span>
                  <Pills items={p.lookingFor} tone="look" />
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs leading-relaxed text-white/40">
          20 is too many for one conversation, so each group splits into pods of 4–6 that rotate every 15 minutes.
        </p>
      </Card>
    </DemoPage>
  );
}
