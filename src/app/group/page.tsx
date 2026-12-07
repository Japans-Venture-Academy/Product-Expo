"use client";

import { getMyGroup } from "@/actions/attendee";
import { Card, linkClass, Loading, Notice, Page, sectionTitleClass } from "@/components/ui";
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
      <div
        className="mb-4 rounded-3xl p-7 text-center text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.35)]"
        style={{ backgroundColor: group.colorHex, boxShadow: `0 0 48px ${group.colorHex}66` }}
      >
        <p className="text-sm opacity-90">Find the people with the</p>
        <p className="my-1 text-5xl font-black tracking-[-0.04em]" data-testid="group-color">
          {group.colorName}
        </p>
        <p className="text-sm opacity-90">sign · {group.members.length} people</p>
      </div>

      <Card>
        <h2 className={sectionTitleClass}>Conversation starters</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-fg/85 marker:text-brand">
          {group.starters.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className={sectionTitleClass}>Members</h2>
        <ul className="-mt-1 divide-y divide-line">
          {group.members.map((m, i) => (
            <li key={i} className="py-3">
              <p className="font-medium">
                {m.name} {m.isMe && <span className="ml-1 rounded-full bg-(image:--grad-red) px-2.5 py-0.5 text-xs font-bold text-white">you</span>}
              </p>
              <p className="text-sm capitalize text-muted">
                {m.role}
                {m.organization ? ` · ${m.organization}` : ""}
              </p>
              <p className="text-xs text-muted">{m.sectors.join(", ")}</p>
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
