"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { GENERAL_IN_KEY, GENERAL_TALKED_KEY, useStoredValue, writeStored } from "./storage";
import { fail, type ActionResult } from "./types";

// Device identity (R5/D17): the phone stores only its secret device token.
// No login and no recovery: another browser means a new profile (accepted).

const TOKEN_KEY = "jva:device_token";

// Set while useResultHandler sends a phone to /register?reason=stale, so the
// generic "no token → /register" redirect below doesn't race it and drop the
// "please register again" note.
let staleRedirect = false;

// After a successful registration: a new profile on this phone.
export function saveToken(token: string): void {
  staleRedirect = false;
  // a new profile meets the launch pad's General afresh
  writeStored(GENERAL_IN_KEY, null);
  writeStored(GENERAL_TALKED_KEY, null);
  writeStored(TOKEN_KEY, token);
}

export function clearToken(): void {
  writeStored(TOKEN_KEY, null);
}

// The stored token for pages that need a registered attendee. Sends phones
// without one to /register. undefined = not read yet (first render).
export function useDeviceToken(): string | null | undefined {
  const token = useStoredValue(TOKEN_KEY);
  const router = useRouter();
  useEffect(() => {
    if (token === null && !staleRedirect) router.replace("/register");
  }, [token, router]);
  return token;
}

export function useStoredToken(): string | null | undefined {
  return useStoredValue(TOKEN_KEY);
}

// Pass every attendee action result through this: when the server no longer
// knows the token (deleted by an admin, or a reset), forget it and go back to
// registration with a note (R4/D16).
export function useResultHandler() {
  const router = useRouter();
  return useCallback(
    <T,>(result: ActionResult<T>): ActionResult<T> => {
      if (!result.ok && result.code === "UNKNOWN_ATTENDEE") {
        staleRedirect = true;
        clearToken();
        router.replace("/register?reason=stale");
      }
      return result;
    },
    [router],
  );
}

// Call a token-authorized read action when the page mounts, again whenever
// `refetchKey` changes (e.g. a phase flag flipped), or on reload().
// A network failure becomes a SERVER_ERROR result (P2: plain retry message).
export function useAttendeeQuery<T>(
  load: (token: string) => Promise<ActionResult<T>>,
  refetchKey: string | number | boolean | null = null,
) {
  const token = useDeviceToken();
  const handle = useResultHandler();
  const [result, setResult] = useState<ActionResult<T> | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    load(token)
      .catch(() => fail("SERVER_ERROR"))
      .then((r) => {
        if (!cancelled) setResult(handle(r));
      });
    return () => {
      cancelled = true;
    };
  }, [token, load, handle, refetchKey, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { token, result, reload };
}
