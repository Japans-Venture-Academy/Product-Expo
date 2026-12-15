"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { buttonClass, secondaryButtonClass } from "@/components/ui";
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
  // the controls right after the admin sends one. The projector (/stage) shows
  // every part of the evening itself, and nobody is there to tap "Got it".
  if (pathname === "/admin" || pathname === "/stage") return null;
  if (!state || !key || stored == null || !state.announcement) return null;
  if (state.announcement_seq <= Number(stored)) return null;
  const dismiss = () => writeStored(key, String(state.announcement_seq));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6">
      <div role="dialog" aria-modal="true" aria-labelledby="announcement-title" className="panel panel--live rise w-full max-w-sm bg-[#0c0a10] p-6">
        <p className="eyebrow">
          From the stage <span className="text-jva">·</span> live
        </p>
        <h2 id="announcement-title" className="mt-2 text-2xl font-black tracking-tight">
          📣 Announcement
        </h2>
        <p className="mt-3 whitespace-pre-wrap text-lg leading-snug text-white/85">{state.announcement}</p>
        {state.recall_round && pathname !== "/guess" ? (
          // A recall round only lasts about a minute: one tap straight to it.
          <>
            <Link href="/guess" className={`${buttonClass} mt-6`} onClick={dismiss}>
              Answer now
            </Link>
            <button type="button" className={`${secondaryButtonClass} mt-3 min-h-11 w-full font-[family-name:var(--font-label)] text-[13px] font-bold uppercase tracking-[0.06em]`} onClick={dismiss}>
              Later
            </button>
          </>
        ) : (
          <button type="button" className={`${buttonClass} mt-6`} onClick={dismiss}>
            Got it
          </button>
        )}
      </div>
    </div>
  );
}
