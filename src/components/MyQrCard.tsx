"use client";

import { useEffect, useRef, useState } from "react";

import { getMyCard } from "@/actions/attendee";
import { QrCode } from "@/components/QrCode";
import { Card, linkClass, mutedClass, Notice, secondaryButtonClass } from "@/components/ui";
import { useAttendeeQuery } from "@/lib/identity";

// "Your QR card" on the home page: a QR code someone else scans with their
// phone camera to open this attendee's card (name, role, Instagram, LinkedIn).
// The code is drawn here on the phone; it only holds the card's public link.

export function MyQrCard({ name }: { name: string }) {
  const { result } = useAttendeeQuery(getMyCard);
  const [shown, setShown] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  // Bring the whole code into view so the tab bar doesn't cover part of it.
  useEffect(() => {
    if (shown) qrRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [shown]);

  if (!result) return null;
  if (!result.ok) {
    return (
      <Card>
        <Notice tone="error">{result.message}</Notice>
      </Card>
    );
  }
  const { cardId, hasLinks } = result.data;
  const url = shown ? `${window.location.origin}/card?id=${cardId}` : null;

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Your QR card</h2>
          <p className={`mt-1 text-sm ${mutedClass}`}>Let someone scan it to get your Instagram and LinkedIn.</p>
        </div>
        <button type="button" className={secondaryButtonClass} aria-expanded={shown} onClick={() => setShown((s) => !s)}>
          {shown ? "Hide" : "Show QR"}
        </button>
      </div>

      {url && (
        <div className="mt-4">
          {/* White box with a wide quiet zone so phone cameras pick it up fast. */}
          <div ref={qrRef} className="qr-box mx-auto w-full max-w-[260px] rounded-2xl bg-white p-5">
            <QrCode text={url} label={`QR code for ${name}'s card`} />
          </div>
          {!hasLinks && (
            <p className={`mt-3 text-center text-sm ${mutedClass}`}>
              You didn&apos;t add Instagram or LinkedIn when you signed up, so your card only shows your name and role.
            </p>
          )}
          <p className="mt-3 text-center text-sm">
            <a href={url} target="_blank" rel="noopener noreferrer" className={linkClass}>
              Preview my card
            </a>
          </p>
        </div>
      )}
    </Card>
  );
}
