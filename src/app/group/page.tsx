"use client";

import { getMyGroup } from "@/actions/attendee";
import { MyQrCode } from "@/components/MyQrCode";
import { Card, faintClass, linkClass, Loading, mutedClass, Notice, Page } from "@/components/ui";
import { useAttendeeQuery } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";
import { instagramUrl } from "@/lib/validation";

export default function GroupPage() {
  const { state } = useEventState();
  // Refetch when the admin reveals the groups.
  const { result } = useAttendeeQuery(getMyGroup, state?.groups_revealed ?? null);

  if (!result || !state) return <Page title="Your group"><Loading /></Page>;
  if (!result.ok) return <Page title="Your group"><Notice tone="error">{result.message}</Notice></Page>;
  const group = result.data;
  if (!group.revealed) {
    return (
      <Page title="Your group">
        <Notice>Networking groups are revealed after the pitches. Stay tuned!</Notice>
      </Page>
    );
  }

  return (
    <Page title="Your group">
      {/* The group's own colour is the point here, so it fills the card;
          a dark wash on top keeps white text readable on light colours. */}
      <div
        className="rise relative mb-4 overflow-hidden rounded-[20px] border border-white/15 p-7 text-center text-white"
        style={{ backgroundColor: group.colorHex, boxShadow: `0 18px 50px -18px ${group.colorHex}` }}
      >
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/10 to-black/40" />
        <div className="relative">
          <p className="text-sm font-medium opacity-90">Find the people with the</p>
          <p className="mt-1 text-5xl font-black tracking-[-0.04em] drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]" data-testid="group-color">
            {group.colorName}
          </p>
          <p className="mt-1 text-sm font-medium opacity-90">sign · {group.members.length} people</p>
        </div>
      </div>

      <MyQrCode
        meetCode={group.myMeetCode}
        title="Scan each other"
        hint="Meet someone? Scan each other's QR codes with your phone camera to see their links and questions picked just for them."
      />

      <Card>
        <h2 className="text-lg font-bold">Conversation starters</h2>
        <ul className="mt-3 space-y-2.5 text-sm text-white/80">
          {group.starters.map((s) => (
            <li key={s} className="flex gap-2.5">
              <span aria-hidden="true" className="mt-0.5 text-jva-text">→</span>
              {s}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Members</h2>
        <ul className="mt-1 divide-y divide-white/[0.07]">
          {group.members.map((m, i) => (
            <li key={i} className="py-3.5">
              <p className="font-bold">
                {m.name} {m.isMe && <span className="ml-1 rounded-full bg-jva/25 px-2 py-0.5 text-[11px] font-medium text-jva-text">(you)</span>}
              </p>
              <p className={`text-sm capitalize ${mutedClass}`}>
                {m.role}
                {m.organization ? ` · ${m.organization}` : ""}
              </p>
              {m.intro && <p className="mt-1 text-sm italic leading-snug text-white/80">“{m.intro}”</p>}
              <p className={`text-xs ${faintClass}`}>{m.sectors.join(", ")}</p>
              <p className="mt-1.5 flex gap-4 text-sm">
                {/* Links are built from validated values only (R3/D15). */}
                {m.instagram && (
                  <a href={instagramUrl(m.instagram)} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    Instagram
                  </a>
                )}
                {m.linkedin && (
                  <a href={m.linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    LinkedIn
                  </a>
                )}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  );
}
