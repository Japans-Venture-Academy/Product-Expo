"use client";

import { useEventState } from "@/lib/useEventState";

// Failure-modes table: a failed poll must be visible, not silent.
export function ConnectionBanner() {
  const { error } = useEventState();
  if (!error) return null;
  return (
    <div
      role="alert"
      className="sticky top-0 z-40 flex items-center justify-center gap-2.5 border-b border-amber-400/40 bg-[#2a1a05]/95 px-4 py-2.5 text-center text-sm font-medium text-amber-100"
    >
      <span aria-hidden="true" className="inline-block h-2 w-2 animate-pulse rounded-full bg-amber-400" />
      Can&apos;t reach the event server. Retrying…
    </div>
  );
}
