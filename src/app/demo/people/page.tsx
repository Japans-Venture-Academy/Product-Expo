"use client";

import Link from "next/link";
import { useState } from "react";

import { buttonClass, Card, inputClass, secondaryButtonClass } from "@/components/ui";

import { DemoPage, Tag } from "../_components/kit";
import { ProfileCard } from "../_components/profile";
import { PEOPLE, type Person } from "../_lib/data";
import { useDemo } from "../_lib/store";

// DEMO ONLY: QR card → Save connection + private note → Connections list
// (brief §4, P1 #4). The people are made up.

function Scanned({ person, onClose }: { person: Person; onClose: () => void }) {
  const { state, update } = useDemo();
  const saved = state.saved.find((s) => s.personId === person.id);
  const [note, setNote] = useState(saved?.note ?? "");
  const me = state.profile;
  const common = [
    ...person.sectors.filter((s) => me.sectors.includes(s)),
    ...person.helpWith.filter((h) => me.lookingFor.includes(h)).map((h) => `they help with ${h}`),
    ...me.helpWith.filter((h) => person.lookingFor.includes(h)).map((h) => `you help with ${h}`),
  ];

  function save() {
    update((s) => ({
      ...s,
      saved: [...s.saved.filter((x) => x.personId !== person.id), { personId: person.id, note: note.trim() }],
    }));
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-label={`${person.name}'s card`}
        className="panel mx-auto max-h-[88vh] bg-[#0c0a10] bg-clip-padding w-full max-w-md overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="eyebrow mb-3 flex items-center justify-between">
          <span>Scanned · /card?id=…</span>
          <button type="button" className={secondaryButtonClass} onClick={onClose}>
            Close
          </button>
        </p>
        <ProfileCard p={person} common={common} />
        <div className="mt-5 border-t-2 border-dashed border-white/10 pt-4">
          <label htmlFor="conn-note" className="text-sm text-white/70">
            Private note <span className="text-white/40">(only you see it)</span>
          </label>
          <input
            id="conn-note"
            className={`${inputClass} mt-1`}
            placeholder="e.g. follow up about an internship"
            value={note}
            maxLength={120}
            onChange={(e) => setNote(e.target.value)}
          />
          <button type="button" className={`${buttonClass} mt-3`} onClick={save}>
            {saved ? "Update saved connection" : "Save connection"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DemoPeople() {
  const { state, phase, update } = useDemo();
  const [open, setOpen] = useState<Person | null>(null);
  const saved = state.saved.map((s) => ({ ...s, person: PEOPLE.find((p) => p.id === s.personId) })).filter((s) => s.person);

  return (
    <DemoPage title="People" subtitle="Scan someone's QR, see what you have in common, and save them so you can find them again after the event.">
      <p className="mb-3 flex flex-wrap gap-1.5">
        <Tag kind="new" />
      </p>

      {phase.groupsOut && (
        <Link href="/demo/group" className="panel panel--live mb-4 block p-3.5">
          <span className="eyebrow flex items-center gap-2">
            <span className="live-dot" aria-hidden="true" /> Networking is on
          </span>
          <span className="mt-1 block font-bold">Your group: Blue · Pod 2 → where to go</span>
        </Link>
      )}

      <Card>
        <h2 className="text-lg">Scan a card</h2>
        <p className="mt-1 text-sm text-white/55">Pretend scan: tap someone (all made up for the demo).</p>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {PEOPLE.map((p) => {
            const isSaved = state.saved.some((s) => s.personId === p.id);
            return (
              <li key={p.id}>
                <button type="button" onClick={() => setOpen(p)} className={`${secondaryButtonClass} w-full !justify-start !py-2.5 text-left`}>
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-white">
                      {isSaved ? "✓ " : ""}
                      {p.name}
                    </span>
                    <span className="block truncate text-xs capitalize text-white/50">{p.role}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <h2 className="text-lg">Your connections ({saved.length})</h2>
        {saved.length === 0 ? (
          <p className="mt-2 text-sm text-white/55">Nobody saved yet. Scan a card and press “Save connection”.</p>
        ) : (
          <ul className="mt-1 divide-y divide-white/[0.07]">
            {saved.map(({ person, note }) =>
              person ? (
                <li key={person.id} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" className="min-w-0 text-left" onClick={() => setOpen(person)}>
                      <p className="font-bold">{person.name}</p>
                      <p className="text-sm capitalize text-white/55">
                        {person.role}
                        {person.org ? ` · ${person.org}` : ""}
                      </p>
                      {note ? <p className="mt-1 text-sm italic text-white/75">📝 {note}</p> : <p className="mt-1 text-xs text-white/35">No note</p>}
                    </button>
                    <button
                      type="button"
                      className="shrink-0 text-xs text-white/40 underline"
                      onClick={() => update((s) => ({ ...s, saved: s.saved.filter((x) => x.personId !== person.id) }))}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ) : null,
            )}
          </ul>
        )}
        <p className="mt-3 text-xs leading-relaxed text-white/40">
          Saved only on this phone (like your device token). Only the saved count is a useful “real connection” signal, not scans.
        </p>
      </Card>

      {open && <Scanned key={open.id} person={open} onClose={() => setOpen(null)} />}
    </DemoPage>
  );
}
