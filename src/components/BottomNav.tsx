"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Labels follow the investor journey (Deal Screening → Pitch Meeting → Term
// Sheet → Exit Day); routes stay the same. /group still works but is not in
// the menu: groups are not used on the night.
const LINKS = [
  { href: "/dashboard", label: "Home" },
  { href: "/guess", label: "Screening" },
  { href: "/pitch", label: "Pitch" },
  { href: "/invest", label: "Invest" },
  { href: "/results", label: "Exit" },
];

const HIDDEN_ON = ["/", "/register", "/admin", "/stage"];

export function BottomNav() {
  const pathname = usePathname();
  if (HIDDEN_ON.includes(pathname)) return null;
  return (
    // Styled like the JVA website's top menu (dark bar, glowing red line,
    // red dot under the active page). No backdrop blur: blurring the moving
    // swirl behind it would make the phone redraw the blur many times a second.
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 bg-[rgb(10_10_15/0.94)] shadow-[0_-1px_0_rgb(255_255_255/0.06)]">
      <div aria-hidden="true" className="nav-line top-0" />
      <ul className="mx-auto flex max-w-md justify-between px-2 pb-[env(safe-area-inset-bottom)]">
        {LINKS.map((link) => {
          const active = pathname === link.href;
          return (
            <li key={link.href} className="flex-1">
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1.5 pb-2 pt-3 text-[13px] transition-colors ${active ? "font-bold text-white" : "font-medium text-white/65"}`}
              >
                {link.label}
                <span
                  aria-hidden="true"
                  className={`size-[5px] rounded-full bg-brand transition-transform duration-300 ease-jva ${active ? "scale-100" : "scale-0"}`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
