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

// Set once this phone's rocket has lifted off at the investing reveal (the
// astronaut boarded and the phone moved into the Dashboard). From then on the
// launch pad sends the phone straight to the Dashboard, which has no Exit.
export const launchedKey = (epoch: string) => `jva:launched:${epoch}`;

// This phone's term-sheet signature (a small PNG data URL). Stays on the
// phone, never sent to the server; filled in again when they re-sign.
export const signatureKey = (epoch: string) => `jva:signature:${epoch}`;
