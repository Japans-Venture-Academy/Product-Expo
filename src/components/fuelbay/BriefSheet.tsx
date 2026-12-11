"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import { BRIEF_FIELDS, type Brief } from "@/lib/brief";

type Props = {
  name: string;
  tag: string;
  color: string;
  brief: Brief;
  onClose(): void;
};

// The investment brief (approved 2026-12-11): a paper sheet like the term
// sheet, with the same 7 lines for every startup. Opened from a tank's info
// card once investing opens; the page closes it on Escape. Styles: fb-sheet
// (shared with the term sheet) and fb-brief in globals.css.
export function BriefSheet({ name, tag, color, brief, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  return (
    <div
      className="fb-sheet-wrap"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="fb-sheet fb-brief"
        role="dialog"
        aria-modal="true"
        aria-label={`${name} brief`}
        style={{ "--c": color } as CSSProperties}
      >
        <p className="fb-sheet-kicker">Investment brief · {tag}</p>
        <h2 className="fb-sheet-title">{name}</h2>
        <dl className="fb-brief-list">
          {BRIEF_FIELDS.map((field) => (
            <div key={field.key}>
              <dt>{field.label}</dt>
              <dd>{brief[field.key]}</dd>
            </div>
          ))}
        </dl>
        <div className="fb-sheet-actions">
          <button type="button" className="fb-sheet-go" onClick={onClose}>
            Back to the bay
          </button>
        </div>
      </div>
    </div>
  );
}
