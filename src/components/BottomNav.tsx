"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { useStoredToken } from "@/lib/identity";
import { investedKey, useStoredValue } from "@/lib/storage";
import type { EventState } from "@/lib/types";
import { useEventState } from "@/lib/useEventState";

// Simple 24px line icons (stroke = currentColor) so they follow the tab colour.
const ICONS: Record<string, ReactNode> = {
  home: <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />,
  quiz: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.6" />
      <path d="M12 17h.01" />
    </>
  ),
  pitch: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </>
  ),
  invest: <path d="M4 18 9.5 12.5l3.5 3.5L20 9M14.5 9H20v5.5" />,
  badge: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="1" />
      <circle cx="12" cy="11" r="2.5" />
      <path d="M8 17c.8-1.6 2.2-2.4 4-2.4s3.2.8 4 2.4M10 2.5h4" />
    </>
  ),
};

// A tab shows a pulsing red dot while its phase is live, so people know
// where to go without the host having to say it.
// `done` = this phone already did the thing, so stop calling them there.
// Labels follow the investor journey (Deal Screening → Pitch Meeting → Term
// Sheet); routes stay the same. Exit Day lives on the badge page's Results tab. /group still works but is not in
// the menu: groups are not used on the night.
// `color` = the section's colour on the rocket's signs (Home = JVA red).
const LINKS: { href: string; label: string; icon: string; color: string; live?: (s: EventState, done: { invested: boolean }) => boolean }[] = [
  { href: "/launchpad", label: "Home", icon: "home", color: "#ff1a1a" },
  { href: "/guess", label: "Screening", icon: "quiz", color: "#a46bff", live: (s) => s.guessing_open || s.recall_round !== null },
  { href: "/pitch", label: "Pitch", icon: "pitch", color: "#ff4d6d", live: (s) => s.qa_open },
  { href: "/invest", label: "Invest", icon: "invest", color: "#2ecc71", live: (s, done) => s.investing_open && !done.invested },
  { href: "/dashboard", label: "Dashboard", icon: "badge", color: "#3fa9ff" },
];

// The launch pad is its own full-screen navigation (the rocket); /stage is the projector.
// The badge page and the fuel bay (Invest) are rooms in the rocket with their own Exit,
// and so is the Timeline hologram on the pad. So is the comms deck (Pitch), and the
// Internship Board, where the talk with the General carries on.
const HIDDEN_ON = ["/", "/register", "/admin", "/launchpad", "/stage", "/dashboard", "/invest", "/guess", "/timeline", "/pitch", "/internships"];

export function BottomNav() {
  const pathname = usePathname();
  const { state } = useEventState();
  const invested = useStoredValue(state ? investedKey(state.event_epoch) : null) === "1";
  const token = useStoredToken();
  if (HIDDEN_ON.includes(pathname)) return null;
  // A scanned QR card can be opened by someone who never registered: the tabs
  // would only send them to /register, so hide them there.
  if (pathname === "/card" && !token) return null;
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-white/[0.09] bg-[#08060b]">
      <ul className="mx-auto flex max-w-md justify-between px-1 pb-[env(safe-area-inset-bottom)]">
        {LINKS.map((link) => {
          const active = pathname === link.href;
          const live = !!(state && link.live?.(state, { invested }));
          return (
            <li key={link.href} className="flex-1">
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                style={active ? { color: link.color } : undefined}
                className={`relative flex flex-col items-center gap-1 pb-2.5 pt-2.5 font-[family-name:var(--font-label)] text-[9.5px] uppercase tracking-[0.04em] transition-colors ${active ? "" : "text-white/45"}`}
              >
                {active && <span aria-hidden="true" className="absolute -top-0.5 left-1/2 h-1 w-8 -translate-x-1/2 bg-current" />}
                <span className="relative">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className={`h-[22px] w-[22px] fill-none stroke-current stroke-[2] [stroke-linecap:square] [stroke-linejoin:miter] ${active ? "drop-shadow-[0_0_6px_currentColor]" : ""}`}
                  >
                    {ICONS[link.icon]}
                  </svg>
                  {live && <span aria-hidden="true" className="live-dot absolute -right-1.5 -top-1" />}
                </span>
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
