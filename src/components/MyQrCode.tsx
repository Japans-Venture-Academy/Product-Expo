"use client";

import { QRCodeSVG } from "qrcode.react";
import { useSyncExternalStore } from "react";

import { Card, mutedClass } from "@/components/ui";

// The attendee's personal networking QR. It opens /meet?code=<code> on whoever
// scans it with their normal phone camera: no scanner app needed. The code is
// public (it only shows the profile); the secret device token never goes in it.

// The site's own address, read in the browser so the QR works on any host
// (localhost, Vercel, a backup VM). Empty while rendering on the server.
function useOrigin(): string {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}

// A query string rather than /meet/<code>: a dynamic path segment would stop
// the shared layout (BottomNav reads the pathname) from prerendering.
export function meetPath(code: string): string {
  return `/meet?code=${encodeURIComponent(code)}`;
}

export function MyQrCode({ meetCode, title = "Your networking QR", hint }: { meetCode: string; title?: string; hint?: string }) {
  const origin = useOrigin();
  const url = `${origin}${meetPath(meetCode)}`;

  return (
    <Card>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className={`mt-1 text-sm ${mutedClass}`}>
        {hint ?? "When you meet people, let them scan this with their phone camera. They'll see your profile, your links and questions to ask you."}
      </p>
      {/* White box with padding: QR codes need a light "quiet zone" to scan reliably on a dark page. */}
      <div className="mx-auto mt-4 w-fit rounded-2xl bg-white p-4" data-testid="my-qr" data-meet-path={meetPath(meetCode)}>
        {origin ? (
          <QRCodeSVG value={url} size={200} level="M" marginSize={0} title="Your networking QR code" />
        ) : (
          <div className="h-[200px] w-[200px]" aria-hidden="true" />
        )}
      </div>
      <p className={`mt-3 text-center text-xs ${mutedClass}`}>To scan someone else, open your camera and point it at their code.</p>
    </Card>
  );
}
