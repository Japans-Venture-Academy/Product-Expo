"use client";

import { useEffect, useRef, useState } from "react";

import { getMyCard } from "@/actions/attendee";
import { QrCode } from "@/components/QrCode";
import { Notice } from "@/components/ui";
import { useAttendeeQuery } from "@/lib/identity";

// "Your QR card" on the badge page's Crew tab: a QR code someone else scans
// with their phone camera to open this attendee's card (name, role,
// Instagram, LinkedIn). The code is drawn here on the phone; it only holds
// the card's public link. Styled for the cockpit screen (ck- classes).

export function MyQrCard({ name }: { name: string }) {
  const { result } = useAttendeeQuery(getMyCard);
  const [shown, setShown] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  // Bring the whole code into view.
  useEffect(() => {
    if (shown) qrRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [shown]);

  if (!result) return null;
  if (!result.ok) return <Notice tone="error">{result.message}</Notice>;
  const { cardId, hasLinks } = result.data;
  const url = shown ? `${window.location.origin}/card?id=${cardId}` : null;

  return (
    <section aria-labelledby="qr-title">
      <h2 id="qr-title" className="ck-sec">
        Your QR card
      </h2>
      <div className="ck-split">
        <p className="ck-text">Let someone scan it to get your Instagram and LinkedIn.</p>
        <button type="button" className="ck-btn" aria-expanded={shown} onClick={() => setShown((s) => !s)}>
          {shown ? "Hide" : "Show QR"}
        </button>
      </div>

      {url && (
        <div className="mt-4">
          {/* White box with a wide quiet zone so phone cameras pick it up fast. */}
          <div ref={qrRef} className="qr-box mx-auto w-full max-w-[240px] bg-white p-5">
            <QrCode text={url} label={`QR code for ${name}'s card`} />
          </div>
          {!hasLinks && (
            <p className="ck-text mt-3 text-center">You didn&apos;t add Instagram or LinkedIn when you signed up, so your card only shows your name and role.</p>
          )}
          <p className="mt-3 text-center">
            <a href={url} target="_blank" rel="noopener noreferrer" className="ck-link">
              Preview my card ›
            </a>
          </p>
        </div>
      )}
    </section>
  );
}
