"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type CSSProperties } from "react";

import { STARTUPS } from "@/content/startups";
import { useStoredToken } from "@/lib/identity";
import { useStoredValue, writeStored } from "@/lib/storage";
import { useEventState } from "@/lib/useEventState";

// Q&A notification (2026-12-15): when an organizer opens Q&A for the startup
// on stage, every registered phone gets a banner from the top: "Q&A open ·
// Ask {startup}". Tapping it opens the Pitch room; the X hides it. It shows
// once per pitch (remembered per event epoch), never on the Pitch room itself
// (being there counts as seen), the admin pages or the projector.
const seenKey = (epoch: string) => `jva:qa-seen:${epoch}`;
const HIDDEN_ON = ["/pitch", "/admin", "/stage", "/register"];

export function QaAlert() {
  const { state } = useEventState();
  const pathname = usePathname();
  const token = useStoredToken();
  const key = state ? seenKey(state.event_epoch) : null;
  const seen = useStoredValue(key);

  const pitch = state?.qa_open ? state.current_pitch : null;
  const startup = STARTUPS.find((s) => s.id === pitch);
  const onPitch = pathname === "/pitch";
  const show = !!startup && !!token && !!key && seen !== undefined && seen !== startup.id && !HIDDEN_ON.includes(pathname);

  // Already in the Pitch room while Q&A opens: nothing to tell them later.
  useEffect(() => {
    if (onPitch && startup && key && seen !== startup.id) writeStored(key, startup.id);
  }, [onPitch, startup, key, seen]);

  // A short buzz where phones allow it (Android; iPhones ignore it).
  useEffect(() => {
    if (!show) return;
    try {
      navigator.vibrate?.([120, 80, 120]);
    } catch {
      // not allowed before the first tap: the banner is enough
    }
  }, [show]);

  if (!show || !startup || !key) return null;
  const dismiss = () => writeStored(key, startup.id);

  return (
    <div className="qa-alert" role="status" style={{ "--c": startup.color } as CSSProperties}>
      <Link href="/pitch" className="qa-alert-go" onClick={dismiss}>
        <span className="qa-alert-tag">
          <span className="live-dot" aria-hidden="true" />
          Q&amp;A open
        </span>
        <span className="qa-alert-text">
          Ask <b>{startup.name}</b> a question
        </span>
        <span className="qa-alert-arrow" aria-hidden="true">
          ›
        </span>
      </Link>
      <button type="button" className="qa-alert-x" aria-label="Hide" onClick={dismiss}>
        ×
      </button>
    </div>
  );
}
