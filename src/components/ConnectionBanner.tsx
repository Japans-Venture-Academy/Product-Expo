"use client";

import { useEventState } from "@/lib/useEventState";

// Failure-modes table: a failed poll must be visible, not silent.
export function ConnectionBanner() {
  const { error } = useEventState();
  if (!error) return null;
  return (
    <div role="alert" className="sticky top-0 z-40 bg-amber-500 px-4 py-2 text-center text-sm font-medium text-white">
      Can&apos;t reach the event server. Retrying…
    </div>
  );
}
