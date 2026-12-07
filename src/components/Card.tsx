"use client";

import { useEffect, useRef, type ReactNode } from "react";

// One shared observer: a panel's navy edge only turns while the panel is on
// screen (like the JVA website). Pages hidden by Cache Components
// (display:none) count as off screen, so they cost nothing.
let observer: IntersectionObserver | null = null;

function liveObserver(): IntersectionObserver {
  observer ??= new IntersectionObserver((entries) => {
    for (const e of entries) e.target.toggleAttribute("data-live", e.isIntersecting);
  });
  return observer;
}

export function useLiveBorder<T extends Element>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const o = liveObserver();
    o.observe(el);
    return () => o.unobserve(el);
  }, []);
  return ref;
}

export type CardTone = "default" | "gold" | "danger";

// Panel with the animated navy edge and two soft red corner glows.
export function Card({ children, className = "", tone = "default" }: { children: ReactNode; className?: string; tone?: CardTone }) {
  const ref = useLiveBorder<HTMLElement>();
  const ring = tone === "gold" ? "gborder--gold" : tone === "danger" ? "gborder--danger" : "";
  return (
    <section ref={ref} className={`gborder ${ring} mb-4 p-5 ${className}`}>
      <span aria-hidden="true" className="blob blob--tr" />
      <span aria-hidden="true" className="blob blob--bl" />
      {children}
    </section>
  );
}
