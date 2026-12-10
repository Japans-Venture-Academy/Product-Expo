"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { EVENT_DATE, EVENT_TZ, TIMELINE } from "@/content/timeline";
import { formatCountdown, upNext, venueClock } from "@/lib/upnext";

// Dashboard card: what's next on the timeline, with a live countdown on the
// day, and a row of dots for the whole evening (yellow = already started).
export function UpNext() {
  // The clock only starts after mount, so the server and the phone render the
  // same thing first (no hydration mismatch, nothing time-based at build time).
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  if (!now) return <section className="panel mb-4 h-[168px]" aria-hidden="true" />;

  const next = upNext(TIMELINE, EVENT_DATE, venueClock(now, EVENT_TZ));
  const started = next.kind === "done" ? TIMELINE.length : next.index; // items already under way
  const label = next.kind === "before" ? "First up · Tue 15 Dec" : next.kind === "soon" ? `Up next · ${next.item.time}` : "Now";

  return (
    <section className="panel px-upnext rise mb-4 p-4" aria-labelledby="upnext-title">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow !text-[#ffd84a]">{label}</p>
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
