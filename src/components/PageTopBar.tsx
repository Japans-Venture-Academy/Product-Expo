"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";

import { useStoredToken } from "@/lib/identity";

// The top of every attendee page: "‹ Rocket" back to the launch pad, the JVA
// logo in the middle, and a chip naming this section in its rocket colour
// (the same colours as the signs beside the rocket).
const SECTIONS: Record<string, { label: string; color: string }> = {
  "/dashboard": { label: "Dashboard", color: "#3fa9ff" },
  "/guess": { label: "Screening", color: "#a46bff" },
  "/pitch": { label: "Pitch", color: "#ff4d6d" },
  "/invest": { label: "Invest", color: "#2ecc71" },
  "/timeline": { label: "Timeline", color: "#3dff8a" },
  "/team": { label: "Team", color: "#f3e3c3" },
  "/internships": { label: "Internship Board", color: "#ffd84a" },
  "/group": { label: "Group", color: "#f3e3c3" },
};
// No way back to the rocket from these: not registered yet, or organizer pages.
const NO_BACK = ["/", "/register", "/admin", "/stage"];
// Pages with their own Exit at the bottom left instead.
const OWN_EXIT = ["/card"];

export function PageTopBar() {
  const pathname = usePathname();
  const token = useStoredToken();
  const section = SECTIONS[pathname];
  const back = !!token && !NO_BACK.includes(pathname) && !OWN_EXIT.includes(pathname);
  return (
    <div className="px-topbar">
      {back ? (
        <Link href="/launchpad" className="px-pill">
          <svg aria-hidden="true" viewBox="0 0 6 10" width="6" height="10" shapeRendering="crispEdges" fill="currentColor">
            <path d="M4 0h2v2H4zM2 2h2v2H2zM0 4h2v2H0zM2 6h2v2H2zM4 8h2v2H4z" />
          </svg>
          Rocket
        </Link>
      ) : (
        <span />
      )}
      {/* Plain <img>: one small static logo doesn't need next/image's loader. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/jva-logo-white.png" alt="JVA" width={34} height={28} className="px-logo logo-glow" />
      {section ? (
        <span className="px-pill px-pill-sec" style={{ "--c": section.color } as CSSProperties}>
          {section.label}
        </span>
      ) : (
        <span />
      )}
    </div>
  );
}
