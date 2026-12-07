"use client";

import { useEventState } from "@/lib/useEventState";

// Failure-modes table: a failed poll must be visible, not silent.
export function ConnectionBanner() {
  const { error } = useEventState();
  if (!error) return null;
  return (
    // Rendered inside the sticky TopBar, so it stays visible while scrolling.
    <div role="alert" className="bg-caution px-4 py-2 text-center text-sm font-bold text-ink">
      Can&apos;t reach the event server. Retrying…
    </div>
  );
}
