"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { EVENT_DATE, EVENT_TZ, TIMELINE } from "@/content/timeline";
import { formatCountdown, upNextLive, venueClock } from "@/lib/upnext";
import { useEventState } from "@/lib/useEventState";

// Dashboard card: where the evening is, as the organizers move it (Host
// remote → event_state.timeline_now), with a countdown to doors on the day,
// and a row of dots for the whole evening (yellow = already started).
export function UpNext() {
  const { state } = useEventState();
  // The clock only starts after mount, so the server and the phone render the
  // same thing first (no hydration mismatch, nothing time-based at build time).
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  if (!now || !state) return <section className="panel mb-4 h-[168px]" aria-hidden="true" />;

  const next = upNextLive(TIMELINE, state.timeline_now, EVENT_DATE, venueClock(now, EVENT_TZ));
  const started = next.kind === "done" ? TIMELINE.length : next.index; // items already under way
  const label =
    next.kind === "before" ? "First up · Tue 15 Dec" : next.kind === "soon" ? `Up next · ${next.item.time}` : next.kind === "now" ? "Happening now" : "Now";

  return (
    <section className="panel px-upnext rise mb-4 p-4" aria-labelledby="upnext-title">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow flex items-center gap-2 !text-[#ffd84a]">
          {next.kind === "now" && <span className="live-dot" aria-hidden="true" />}
          {label}
        </p>
        {next.kind === "soon" && (
          <p className="px-title text-2xl tabular-nums text-[#ffd84a]" aria-label={`Starts in ${formatCountdown(next.seconds)}`}>
            {formatCountdown(next.seconds)}
          </p>
        )}
      </div>
      <h2 id="upnext-title" className="mt-2 text-2xl leading-tight">
        {next.kind === "done" ? "That's a wrap. Thank you!" : next.item.title}
      </h2>
      {next.kind !== "done" && next.item.description && <p className="mt-1 text-sm leading-relaxed text-white/65">{next.item.description}</p>}
      {next.kind === "now" && next.next && (
        <p className="mt-2 text-sm text-white/80">
          <span className="font-[family-name:var(--font-label)] text-[11px] uppercase tracking-wide text-white/45">Then · {next.next.time}</span>{" "}
          {next.next.title}
        </p>
      )}
      <ol className="px-tl mt-4" aria-label="Evening progress">
        {TIMELINE.map((item, i) => (
          <li key={item.time} className={i < started ? "done" : i === started ? "now" : ""}>
            <span className="sr-only">
              {item.time} {item.title}
              {i < started ? " (started)" : ""}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-1.5 flex justify-between font-[family-name:var(--font-label)] text-[10px] text-white/45">
        <span>{TIMELINE[0].time}</span>
        <Link href="/timeline" className="underline decoration-white/25 underline-offset-2">
          Full timeline
        </Link>
        <span>{TIMELINE[TIMELINE.length - 1].time}</span>
      </div>
    </section>
  );
}
