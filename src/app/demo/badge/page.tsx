"use client";

import { Card, inputClass } from "@/components/ui";
import { SECTORS } from "@/content/sectors";
import { STARTUPS } from "@/content/startups";

import { Chip, DemoPage, Tag } from "../_components/kit";
import { ProfileCard } from "../_components/profile";
import { HELP_WITH, LOOKING_FOR } from "../_lib/data";
import { useDemo, type Profile } from "../_lib/store";

// DEMO ONLY: badge = conversation signals, and the owner picks what the QR
// card shows (brief §3A and §4).

const SHOW: { key: keyof Profile["show"]; label: string }[] = [
  { key: "org", label: "Organization" },
  { key: "intro", label: "One-line intro" },
  { key: "signals", label: "Can help / Looking for" },
  { key: "interests", label: "Interests" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "instagram", label: "Instagram" },
];

function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export default function DemoBadge() {
  const { state, update } = useDemo();
  const p = state.profile;
  const set = (patch: Partial<Profile>) => update((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  const show = (key: keyof Profile["show"]) => set({ show: { ...p.show, [key]: !p.show[key] } });

  const badges = [
    { name: "Explorer", got: state.viewed.length >= STARTUPS.length, how: `Open all ${STARTUPS.length} team cards (${state.viewed.length}/${STARTUPS.length})` },
    { name: "Curious", got: state.questions.length > 0, how: "Ask a founder a question" },
    { name: "Connector", got: state.saved.length >= 3, how: `Save 3 connections (${state.saved.length}/3)` },
  ];

  return (
    <DemoPage title="Your badge" subtitle="Your badge is a conversation starter: what you can help with, and what you're looking for.">
      <p className="mb-3 flex flex-wrap gap-1.5">
        <Tag kind="new" />
        <Tag kind="ok" />
      </p>

      <Card live>
        <p className="eyebrow mb-3">What people see when they scan your QR</p>
        <ProfileCard
          p={{
            name: p.name,
            role: "student",
            org: p.show.org ? p.org : undefined,
            intro: p.show.intro ? p.intro : undefined,
            sectors: p.show.interests ? p.sectors : undefined,
            helpWith: p.show.signals ? p.helpWith : undefined,
            lookingFor: p.show.signals ? p.lookingFor : undefined,
            linkedin: p.show.linkedin,
            instagram: p.show.instagram ? "ren.builds" : undefined,
          }}
        />
      </Card>

      <Card>
        <h2 className="text-lg">Show on my card</h2>
        <p className="mt-1 text-sm text-white/55">You choose. Turn things off any time.</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SHOW.map((s) => (
            <Chip key={s.key} small on={p.show[s.key]} onClick={() => show(s.key)}>
              {p.show[s.key] ? "✓ " : ""}
              {s.label}
            </Chip>
          ))}
        </div>
        <p className="mt-3 text-sm text-white/45">🔒 Email: never shown. Only the organizers see it.</p>
      </Card>

      <Card>
        <h2 className="text-lg">I can help with</h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {HELP_WITH.map((h) => (
            <Chip key={h} small on={p.helpWith.includes(h)} onClick={() => set({ helpWith: toggle(p.helpWith, h) })}>
              {h}
            </Chip>
          ))}
        </div>
        <h2 className="mt-5 text-lg">I&apos;m looking for</h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {LOOKING_FOR.map((h) => (
            <Chip key={h} small on={p.lookingFor.includes(h)} onClick={() => set({ lookingFor: toggle(p.lookingFor, h) })}>
              {h}
            </Chip>
          ))}
        </div>
        <h2 className="mt-5 text-lg">Interested in</h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SECTORS.map((h) => (
            <Chip key={h} small on={p.sectors.includes(h)} onClick={() => set({ sectors: toggle(p.sectors, h) })}>
              {h}
            </Chip>
          ))}
        </div>
        <label className="mt-5 block text-sm text-white/70" htmlFor="intro">
          One-line intro
        </label>
        <input id="intro" className={`${inputClass} mt-1`} value={p.intro} maxLength={80} onChange={(e) => set({ intro: e.target.value })} />
        <p className="mt-3 text-xs leading-relaxed text-white/40">
          In the real sign-up, “Can help with” would replace nothing: it adds one row of taps to step 2, next to the existing “What are you here
          for?” (which becomes “Looking for”). Links stay optional and can be added later here.
        </p>
      </Card>

      <Card>
        <h2 className="text-lg">Tonight&apos;s badges</h2>
        <p className="mt-1 text-sm text-white/55">Small extras that also tell people what you did. The conversation is the point, not the collection.</p>
        <ul className="mt-3 grid grid-cols-3 gap-2 text-center">
          {badges.map((b) => (
            <li key={b.name} className={`border-2 px-1.5 py-2.5 ${b.got ? "border-amber-300/70 bg-amber-300/10" : "border-white/10"}`}>
              <p className={`font-[family-name:var(--font-label)] text-[11px] uppercase ${b.got ? "text-amber-300" : "text-white/45"}`}>
                {b.got ? "★ " : ""}
                {b.name}
              </p>
              <p className="mt-1 text-[11px] leading-tight text-white/45">{b.got ? "earned" : b.how}</p>
            </li>
          ))}
        </ul>
      </Card>
    </DemoPage>
  );
}
