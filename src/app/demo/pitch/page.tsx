"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { buttonClass, Card, inputClass, Notice } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { formatYen } from "@/lib/constants";

import { AmountControl, Chip, DemoPage, ReasonChips, StartupHeader, SummaryCard, Tag } from "../_components/kit";
import type { DemoStartup } from "../_lib/data";
import { reactionOf, useDemo } from "../_lib/store";

// DEMO ONLY: Pitch Meeting with team cards and one-tap reactions (P1 #1–#3).

function Reactions({ startup }: { startup: DemoStartup }) {
  const { state, phase, react } = useDemo();
  const r = reactionOf(state, startup.id);
  const canDraft = !phase.closed;
  return (
    <div className="mt-4 border-t-2 border-dashed border-white/10 pt-3">
      <p className="eyebrow flex items-center gap-2">
        Your take <span className="normal-case tracking-normal text-white/35">· optional, 2 seconds</span>
      </p>
      <div className="mt-2">
        <Chip on={r.interested} onClick={() => react(startup.id, { interested: !r.interested })}>
          {r.interested ? "★ Interested" : "☆ Interested"}
        </Chip>
      </div>
      <p className="mt-3 text-sm text-white/60">What stood out?</p>
      <div className="mt-1.5">
        <ReasonChips id={startup.id} />
      </div>
      <label className="mt-3 block text-sm text-white/60" htmlFor={`note-${startup.id}`}>
        Private note <span className="text-white/35">(only on your phone)</span>
      </label>
      <textarea
        id={`note-${startup.id}`}
        className={`${inputClass} mt-1 h-16 resize-none !text-[15px]`}
        placeholder="e.g. strong team, unsure who pays"
        value={r.note}
        maxLength={200}
        onChange={(e) => react(startup.id, { note: e.target.value })}
      />
      <details className="mt-3" open={r.draft > 0}>
        <summary className="cursor-pointer text-sm text-white/70">
          Pencil in a draft amount {r.draft > 0 && <b className="text-white">· {formatYen(r.draft)}</b>}
        </summary>
        <p className="mt-1 text-xs text-white/40">Not sent. You confirm everything in the final round after the last pitch.</p>
        <AmountControl id={startup.id} color={startup.color} disabled={!canDraft} />
      </details>
    </div>
  );
}

function AskFounder({ startup }: { startup: DemoStartup }) {
  const { state, update } = useDemo();
  const [body, setBody] = useState("");
  const [sent, setSent] = useState(false);
  const mine = state.questions.filter((q) => q.startupId === startup.id);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    update((s) => ({ ...s, questions: [...s.questions, { startupId: startup.id, body: body.trim() }] }));
    setBody("");
    setSent(true);
  }

  return (
    <Card>
      <form onSubmit={onSubmit}>
        <label htmlFor="question" className="block text-lg font-bold">
          Ask the Founder
        </label>
        <p className="text-sm text-white/60">Goes to {startup.name} (same as today).</p>
        <textarea
          id="question"
          className={`${inputClass} mt-3 h-24 resize-none`}
          value={body}
          maxLength={280}
          onChange={(e) => {
            setBody(e.target.value);
            setSent(false);
          }}
        />
        <button type="submit" className={`${buttonClass} mt-3`} disabled={body.trim() === ""}>
          Send question
        </button>
      </form>
      {sent && <p className="mt-3 text-sm text-emerald-300">Question sent!</p>}
      {mine.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-white/60">
          {mine.map((q, i) => (
            <li key={i}>“{q.body}”</li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function DemoPitch() {
  const { state, phase, update } = useDemo();
  const onStage = STARTUPS.find((s) => s.id === phase.onStage);

  const markViewed = (s: DemoStartup) => {
    if (phase.unlocked(s.id) && !state.viewed.includes(s.id)) update((st) => ({ ...st, viewed: [...st.viewed, s.id] }));
  };

  return (
    <DemoPage title="Pitch Meeting" subtitle="Follow each team on one card. React in a tap, then look back at everything before you invest.">
      <p className="mb-3 flex flex-wrap gap-1.5">
        <Tag kind="new" />
      </p>

      {onStage ? (
        <>
          <Card live>
            <p className="eyebrow flex items-center gap-2.5">
              <span className="live-dot" aria-hidden="true" /> {phase.qaOpen ? "Q&A now" : "On stage"}
            </p>
            <div className="mt-2">
              <StartupHeader startup={onStage} />
            </div>
            <SummaryCard startup={onStage} open={phase.unlocked(onStage.id)} />
            {phase.unlocked(onStage.id) && <Reactions startup={onStage} />}
          </Card>
          {phase.qaOpen ? (
            <AskFounder startup={onStage} />
          ) : (
            <Notice>Listen first: the full card, reactions and Q&amp;A open when the pitch ends (press ▶ on the host remote).</Notice>
          )}
        </>
      ) : (
        <Card live={phase.finalOpen}>
          <p className="px-title text-xl">All {STARTUPS.length} teams have pitched.</p>
          <p className="mt-1.5 text-sm text-white/65">
            {phase.finalOpen
              ? "The final portfolio round is open: look back at your cards below, then confirm your investments."
              : "Investing is closed."}
          </p>
          {phase.finalOpen && (
            <Link href="/demo/invest" className={`${buttonClass} mt-3`}>
              Finalize my portfolio
            </Link>
          )}
        </Card>
      )}

      <h2 className="mb-2 mt-6 text-xl">All teams</h2>
      <ul className="space-y-3">
        {STARTUPS.map((s) => {
          const r = reactionOf(state, s.id);
          const open = phase.unlocked(s.id);
          return (
            <li key={s.id} className="panel relative overflow-hidden p-3.5">
              <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: s.color }} />
              <details className="pl-1.5" onToggle={(e) => e.currentTarget.open && markViewed(s)}>
                <summary className="cursor-pointer list-none">
                  <StartupHeader
                    startup={s}
                    right={
                      <span className="shrink-0 text-right text-xs text-white/60">
                        {r.interested && <span className="block text-amber-300">★ Interested</span>}
                        {r.draft > 0 && <span className="block tabular-nums">draft {formatYen(r.draft)}</span>}
                        {!open && <span className="block text-white/35">{s.id === phase.onStage ? "on stage" : "not yet"}</span>}
                      </span>
                    }
                  />
                  <p className="mt-1 text-xs text-white/40">{open ? "Tap to open the card" : "Opens after its pitch"}</p>
                </summary>
                <SummaryCard startup={s} open={open} />
                {open && s.id !== phase.onStage && <Reactions startup={s} />}
              </details>
            </li>
          );
        })}
      </ul>
    </DemoPage>
  );
}
