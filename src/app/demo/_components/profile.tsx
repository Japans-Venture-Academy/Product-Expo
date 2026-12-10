"use client";

import { buttonClass, secondaryButtonClass } from "@/components/ui";

import { Pills } from "./kit";

// DEMO ONLY: the scanned-card view, used for "your card" and other people.

export type CardData = {
  name: string;
  role: string;
  org?: string;
  intro?: string;
  sectors?: readonly string[];
  helpWith?: readonly string[];
  lookingFor?: readonly string[];
  linkedin?: boolean;
  instagram?: string;
};

export function ProfileCard({ p, common }: { p: CardData; common?: string[] }) {
  return (
    <div>
      <p className="px-title text-2xl">{p.name}</p>
      <p className="mt-1 text-sm capitalize text-white/85">
        <span className="font-bold text-jva-text">{p.role}</span>
        {p.org ? ` · ${p.org}` : ""}
      </p>
      {p.intro && <p className="mt-1.5 text-sm italic text-white/80">“{p.intro}”</p>}

      {!!p.helpWith?.length && (
        <div className="mt-3">
          <p className="eyebrow mb-1.5 text-[10px] text-emerald-300">Can help with</p>
          <Pills items={p.helpWith} tone="help" />
        </div>
      )}
      {!!p.lookingFor?.length && (
        <div className="mt-2.5">
          <p className="eyebrow mb-1.5 text-[10px] text-amber-300">Looking for</p>
          <Pills items={p.lookingFor} tone="look" />
        </div>
      )}
      {!!p.sectors?.length && (
        <div className="mt-2.5">
          <p className="eyebrow mb-1.5 text-[10px]">Interested in</p>
          <Pills items={p.sectors} />
        </div>
      )}
      {!!common?.length && <p className="mt-3 text-sm text-emerald-300">In common with you: {common.join(", ")}</p>}

      {p.linkedin || p.instagram ? (
        <div className="mt-4 flex gap-2">
          {p.linkedin && (
            <span className={`${buttonClass} !min-h-10 flex-1 !text-[11px]`} aria-disabled="true">
              LinkedIn
            </span>
          )}
          {p.instagram && (
            <span className={`${secondaryButtonClass} min-h-10 flex-1 text-sm`} aria-disabled="true">
              @{p.instagram}
            </span>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-white/45">No social links shared.</p>
      )}
    </div>
  );
}
