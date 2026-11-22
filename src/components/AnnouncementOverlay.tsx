"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { useStoredValue, writeStored } from "@/lib/storage";
import { useEventState } from "@/lib/useEventState";

// Pop-up for admin announcements (plan "Announcements", outside voice #6).
// The phone remembers the last seq it dismissed, per event epoch. On a phone's
// first load in an epoch, the current seq counts as already dismissed, so late
// joiners don't get a stale pop-up.
export function AnnouncementOverlay() {
  const { state } = useEventState();
  const pathname = usePathname();
  const key = state ? `jva:dismissed:${state.event_epoch}` : null;
  const stored = useStoredValue(key);

  useEffect(() => {
    if (state && key && stored === null) writeStored(key, String(state.announcement_seq));
  }, [state, key, stored]);

  // The admin panel shows the last announcement itself; a pop-up would cover
  // the controls right after the admin sends one.
  if (pathname === "/admin") return null;
  if (!state || !key || stored == null || !state.announcement) return null;
  if (state.announcement_seq <= Number(stored)) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6">
      <div role="dialog" aria-modal="true" aria-labelledby="announcement-title" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h2 id="announcement-title" className="text-lg font-bold">
          📣 Announcement
        </h2>
        <p className="mt-3 whitespace-pre-wrap text-gray-800">{state.announcement}</p>
        <button
          type="button"
          className="mt-6 w-full rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white"
          onClick={() => writeStored(key, String(state.announcement_seq))}
        >
          Got it
        </button>
      </div>
    </div>
  );
}
