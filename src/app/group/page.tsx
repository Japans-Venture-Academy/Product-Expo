"use client";

import { getMyGroup } from "@/actions/attendee";
import { Card, Loading, Notice, Page } from "@/components/ui";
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
      <div className="mb-4 rounded-2xl p-6 text-center text-white shadow" style={{ backgroundColor: group.colorHex }}>
        <p className="text-sm opacity-90">Find the people with the</p>
        <p className="text-4xl font-bold" data-testid="group-color">
          {group.colorName}
        </p>
        <p className="text-sm opacity-90">sign · {group.members.length} people</p>
      </div>

      <Card>
        <h2 className="font-semibold">Conversation starters</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {group.starters.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="font-semibold">Members</h2>
        <ul className="mt-2 divide-y divide-gray-100">
          {group.members.map((m, i) => (
            <li key={i} className="py-3">
              <p className="font-medium">
                {m.name} {m.isMe && <span className="text-xs text-indigo-600">(you)</span>}
              </p>
              <p className="text-sm capitalize text-gray-600">
                {m.role}
                {m.organization ? ` · ${m.organization}` : ""}
              </p>
              <p className="text-xs text-gray-500">{m.sectors.join(", ")}</p>
              <p className="mt-1 flex gap-3 text-sm">
                {/* Links are built from validated values only (R3/D15). */}
                {m.instagram && (
                  <a href={instagramUrl(m.instagram)} target="_blank" rel="noopener noreferrer" className="text-indigo-600">
                    Instagram
                  </a>
                )}
                {m.linkedin && (
                  <a href={m.linkedin} target="_blank" rel="noopener noreferrer" className="text-indigo-600">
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
