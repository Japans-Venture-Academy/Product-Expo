"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { buttonClass } from "@/components/ui";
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6">
      <div
        // Always on screen while open, so its navy edge always turns.
        data-live=""
        role="dialog"
        aria-modal="true"
        aria-labelledby="announcement-title"
        className="gborder w-full max-w-sm bg-panel p-7 shadow-[0_40px_80px_-40px_rgb(0_0_0/0.95),0_0_60px_-20px_rgb(233_29_29/0.45)]"
      >
        <span aria-hidden="true" className="blob blob--tr" />
        <span aria-hidden="true" className="blob blob--bl" />
        <p aria-hidden="true" className="text-[11px] font-bold uppercase tracking-[0.35em] text-brand-text">From the host</p>
        <h2 id="announcement-title" className="mt-2 text-2xl font-black tracking-[-0.03em]">
          📣 Announcement
        </h2>
        <p className="mt-3 whitespace-pre-wrap text-fg/85">{state.announcement}</p>
        <button
          type="button"
          className={`${buttonClass} mt-6`}
          onClick={() => writeStored(key, String(state.announcement_seq))}
        >
          Got it
        </button>
      </div>
    </div>
  );
}
