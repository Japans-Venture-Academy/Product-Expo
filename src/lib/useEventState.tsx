"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { STATE_POLL_MS } from "./constants";
import { browserClient } from "./supabase/browser";
import type { EventState } from "./types";

// Phones poll the single event_state row straight from Supabase with the anon
// key (P3): no WebSockets, no Vercel requests. One provider in the root layout
// runs the poll, and every component reads it through useEventState().

// Run `fn` now and every `ms` while the tab is visible; run it again as soon as
// the tab becomes visible. Skips a tick if the previous call hasn't finished.
export function useVisiblePolling(fn: () => Promise<void>, ms: number, enabled = true): void {
  const inFlight = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    const tick = async () => {
      if (document.visibilityState !== "visible" || inFlight.current) return;
      inFlight.current = true;
      try {
        await fn();
      } finally {
        inFlight.current = false;
      }
    };
    void tick();
    const timer = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [fn, ms, enabled]);
}

type EventStateContext = { state: EventState | null; error: boolean };

const Context = createContext<EventStateContext>({ state: null, error: false });

export function EventStateProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<EventStateContext>({ state: null, error: false });

  const load = useCallback(async () => {
    const { data, error } = await browserClient().from("event_state").select("*").eq("id", 1).single();
    // Keep showing the last known state on errors; the banner says it's stale.
    setValue((prev) => (error ? { state: prev.state, error: true } : { state: data, error: false }));
  }, []);

  useVisiblePolling(load, STATE_POLL_MS);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useEventState(): EventStateContext {
  return useContext(Context);
}
