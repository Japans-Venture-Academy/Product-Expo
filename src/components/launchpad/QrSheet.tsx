"use client";

import { useEffect, useRef } from "react";

import { getMyCard } from "@/actions/attendee";
import { QrCode } from "@/components/QrCode";
import { useAttendeeQuery } from "@/lib/identity";

// The attendee's QR card, one tap away on the launch pad (the name chip, top
// right), so people can swap contacts without hunting for it. The only place it is
// shown (2026-12-14): the code just holds the card's public link (/card?id=…).
// Mounted only while open, so getMyCard runs when the phone asks for it.
export function QrSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const { result } = useAttendeeQuery(getMyCard);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const card = result?.ok ? result.data : null;
  const url = card ? `${window.location.origin}/card?id=${card.cardId}` : null;

  return (
    // Tapping the dimmed pad around the card closes it, like the Close button.
    <div className="lp-qr-back" onClick={onClose}>
      <div className="lp-qr" role="dialog" aria-modal="true" aria-labelledby="lp-qr-title" onClick={(e) => e.stopPropagation()}>
        <p id="lp-qr-title" className="lp-qr-title">
          Your QR card
        </p>
        <b className="lp-qr-name">{name}</b>

        {url ? (
          <>
            {/* White box with a wide quiet zone so phone cameras pick it up fast. */}
            <div className="lp-qr-box">
              <QrCode text={url} label={`QR code for ${name}'s card`} />
            </div>
            <p className="lp-qr-text">
              {card?.hasLinks
                ? "Let someone scan it to get your Instagram and LinkedIn."
                : "Let someone scan it to see your card. You didn't add Instagram or LinkedIn, so it shows your name and role."}
            </p>
            <a href={url} target="_blank" rel="noopener noreferrer" className="lp-qr-link">
              Preview my card ›
            </a>
          </>
        ) : (
          <p className="lp-qr-text" role={result && !result.ok ? "alert" : "status"}>
            {result && !result.ok ? result.message : "Loading your card…"}
          </p>
        )}

        <div className="lp-qr-btns">
          <button ref={closeRef} type="button" className="lp-btn lp-btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// A tiny pixel QR mark for the name chip: three finder squares and a few dots.
export function QrMark() {
  return (
    <svg className="lp-qr-mark" viewBox="0 0 9 9" width="14" height="14" shapeRendering="crispEdges" aria-hidden="true">
      <path
        fill="currentColor"
        d="M0 0h3v3H0zM1 1v1h1V1zM6 0h3v3H6zM7 1v1h1V1zM0 6h3v3H0zM1 7v1h1V7zM4 0h1v2H4zM4 4h1v1H4zM6 4h1v1H6zM8 4h1v1H8zM4 6h1v1H4zM6 6h2v1H6zM5 8h1v1H5zM8 7h1v2H8z"
        fillRule="evenodd"
      />
    </svg>
  );
}
