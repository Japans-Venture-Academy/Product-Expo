"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { ConnectionBanner } from "@/components/ConnectionBanner";

// The JVA × Shibuya City bar from the top of the JVA Product Expo website.
// See-through at the top of the page; once you scroll it gets a dark
// background and a glowing red line. No backdrop blur: blurring the moving
// swirl behind it would make the phone redraw the blur many times a second.
export function TopBar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  // The projector page has its own header (F5).
  if (pathname === "/stage") return null;
  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,box-shadow] duration-300 ${scrolled ? "bg-[rgb(10_10_15/0.82)] shadow-[0_1px_0_rgb(255_255_255/0.06)]" : ""}`}
    >
      <div className={`mx-auto flex max-w-md items-center px-4 transition-[height] duration-300 ease-jva ${scrolled ? "h-16" : "h-[68px]"}`}>
        <Link href="/" aria-label="JVA × Shibuya City · Product Expo, home" className="inline-flex items-center gap-3">
          <Image
            src="/jva-logo-white.png"
            alt=""
            width={640}
            height={529}
            unoptimized
            loading="eager"
            className="h-8 w-auto [filter:drop-shadow(0_0_6px_rgb(255_255_255/0.55))_drop-shadow(0_0_18px_rgb(255_255_255/0.2))]"
          />
          <span aria-hidden="true" className="text-base text-faint">
            ×
          </span>
          <Image src="/shibuya-city.png" alt="" width={197} height={72} unoptimized loading="eager" className="h-[26px] w-auto opacity-85" />
        </Link>
      </div>
      <div aria-hidden="true" className={`nav-line bottom-0 ${scrolled ? "opacity-100" : "opacity-0"}`} />
      <ConnectionBanner />
    </header>
  );
}
