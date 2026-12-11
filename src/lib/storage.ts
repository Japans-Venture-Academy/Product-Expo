"use client";

import { useSyncExternalStore } from "react";

// A tiny localStorage store React components can subscribe to. Every access is
// wrapped in try/catch: storage can throw in private mode or in-app browsers.

const listeners = new Set<() => void>();

export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: the value just isn't remembered.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

// undefined while rendering on the server / before hydration; then the value.
export function useStoredValue(key: string | null): string | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => (key ? readStored(key) : null),
    () => undefined,
  );
}

// Set once this phone has saved investments in the current event (epoch), so
// the bottom nav can stop pulsing the Invest tab for them. A reset starts a
// new epoch, which brings the dot back.
export const investedKey = (epoch: string) => `jva:invested:${epoch}`;

// The launch pad's General (scene.ts): set once he has made his entrance on
// this phone, and once they have talked. Tied to the profile: registering again
// (a new device token) forgets both, so a fresh profile sees him march in again
// after its first visit to a section.
export const GENERAL_IN_KEY = "jva:general-in";
export const GENERAL_TALKED_KEY = "jva:general-talked";
