"use client";

import Link from "next/link";
import { useState } from "react";

import { buttonClass, Card, inputClass, Notice, secondaryButtonClass } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { BUDGET, formatYen, INVEST_STEP } from "@/lib/constants";

import { AmountControl, DemoPage, ReasonChips, STICKY_BOTTOM, StartupHeader, Tag } from "../_components/kit";
import { draftTotal, reactionOf, useDemo } from "../_lib/store";

// DEMO ONLY: drafts during the pitches, then one final round (P1 #3), with
// easier amounts on a phone (P0 #3) and both versions of the rule (P0 #2).

const short = (n: number) => (n % 1_000_000 === 0 ? `¥${n / 1_000_000}M` : `¥${(n / 1_000).toLocaleString("en-US")}k`);

export default function DemoInvest() {
  const { state, phase, budget, react, update } = useDemo();
  const [justSent, setJustSent] = useState(false);
  const total = draftTotal(state);
  const remaining = budget - total;
  const submittedTotal = state.submitted ? Object.values(state.submitted).reduce((a, b) => a + (b ?? 0), 0) : 0;
  const dirty = !state.submitted || STARTUPS.some((s) => (state.submitted?.[s.id] ?? 0) !== reactionOf(state, s.id).draft);
  const canSend = phase.finalOpen && (state.mustUseAll ? remaining === 0 : total > 0) && dirty;
  const starred = STARTUPS.filter((s) => reactionOf(state, s.id).interested && phase.unlocked(s.id));

  function splitStarred() {
    // Even ¥50,000 steps; whatever doesn't divide goes to the first ★ team.
    const each = Math.floor(budget / starred.length / INVEST_STEP) * INVEST_STEP;
    const extra = budget - each * starred.length;
    const ids: string[] = starred.map((x) => x.id);
    update((s) => ({
      ...s,
      reactions: Object.fromEntries(
        STARTUPS.map((st) => {
          const i = ids.indexOf(st.id);
          return [st.id, { ...reactionOf(s, st.id), draft: i < 0 ? 0 : each + (i === 0 ? extra : 0) }];
        }),
      ),
    }));
  }

  function send() {
    update((s) => ({ ...s, submitted: Object.fromEntries(STARTUPS.map((st) => [st.id, reactionOf(s, st.id).draft])) }));
    setJustSent(true);
  }

  const title = phase.finalOpen ? "Final portfolio" : phase.closed ? "Your portfolio" : "Draft portfolio";

  return (
    <DemoPage
      title={title}
      subtitle={
        phase.finalOpen
          ? "All teams have pitched. Compare them, adjust, and confirm. You can change it until the host closes the round."
          : phase.closed
            ? "Investing is closed."
            : "Pencil in amounts after each pitch. Nothing is sent until the final round."
      }
    >
      <p className="mb-3 flex flex-wrap gap-1.5">
        <Tag kind="better" />
        <Tag kind="ok" />
      </p>

      <Card live={phase.finalOpen} className="text-center">
        <p className="eyebrow">Your fund</p>
        <p className="mt-2 text-5xl font-black tabular-nums tracking-[-0.04em]">{formatYen(budget)}</p>
        <p className="mt-2 text-sm text-white/60">
          {state.bonus > 0 ? `${short(BUDGET)} + ${short(state.bonus)} due-diligence bonus` : `${short(BUDGET)} starting capital`}
        </p>
        <p className="mt-3 border-t-2 border-dashed border-white/10 pt-3 text-[13px] leading-snug text-white/55">
          Pretend money for tonight&apos;s game: not real money, a trade or shares.
        </p>
        <p className="mt-1.5 text-[13px] font-medium leading-snug text-white/80">
          {state.mustUseAll
            ? "Rule: invest your whole fund."
            : "Rule: invest as much as you like. What you keep doesn't count toward the Audience Award."}
        </p>
        {phase.finalOpen && (
          <p className="mt-3 flex items-center justify-center gap-2.5 text-sm font-semibold">
            <span className="live-dot" aria-hidden="true" />
            {37 + (state.submitted ? 1 : 0)} people have invested
          </p>
        )}
        {(phase.finalOpen || !phase.pitchesDone) && <p className="mt-1 text-xs text-white/40">Team totals stay hidden until the reveal.</p>}
      </Card>

      {/* always on screen while you scroll (P0 #3) */}
      <div className="sticky top-0 z-20 -mx-4 mb-4 border-b-2 border-white/[0.08] bg-[#0c0a10]/95 px-4 pb-2.5 pt-2.5">
        <div className="flex items-baseline justify-between text-sm tabular-nums">
          <span className="text-white/60">
            Allocated <b className="text-white">{formatYen(total)}</b>
          </span>
          <span className={remaining === 0 ? "text-emerald-300" : "text-white/60"}>
            Left <b className={remaining === 0 ? "text-emerald-300" : "text-white"}>{formatYen(remaining)}</b>
          </span>
        </div>
        <div className="mt-1.5 flex h-2.5 overflow-hidden bg-white/[0.07]" aria-hidden="true">
          {STARTUPS.map((s) => (
            <div key={s.id} className="h-full transition-all duration-300" style={{ width: `${(reactionOf(state, s.id).draft / budget) * 100}%`, backgroundColor: s.color }} />
          ))}
        </div>
      </div>

      {!phase.pitchesDone && (
        <Notice>
          Drafts only. Teams you haven&apos;t seen yet stay locked. The final round opens after the last pitch (host remote step{" "}
          {STARTUPS.length * 2 + 1}).
        </Notice>
      )}
      {starred.length > 1 && !phase.closed && (
        <button type="button" className={`${secondaryButtonClass} mb-4 w-full !py-2`} onClick={splitStarred}>
          Split my fund evenly between my {starred.length} ★ teams
        </button>
      )}

      {STARTUPS.map((s) => {
        const r = reactionOf(state, s.id);
        const open = phase.unlocked(s.id);
        return (
          <Card key={s.id} className="!px-3.5">
            <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: s.color }} />
            <div role="group" aria-label={s.name} className="pl-1.5">
              <StartupHeader
                startup={s}
                right={r.interested ? <span className="shrink-0 text-xs text-amber-300">★ Interested</span> : undefined}
              />
              {!open ? (
                <p className="mt-2 text-sm text-white/45">🔒 Opens after its pitch.</p>
              ) : (
                <>
                  <p className="mt-1.5 text-sm text-white/80">{s.hook}</p>
                  {r.note && <p className="mt-1.5 text-sm italic text-white/55">Your note: “{r.note}”</p>}
                  <AmountControl id={s.id} color={s.color} disabled={phase.closed} />
                  {r.draft > 0 && (
                    <div className="mt-3">
                      <p className="text-sm text-white/60">Why this team? (optional)</p>
                      <div className="mt-1.5">
                        <ReasonChips id={s.id} />
                      </div>
                      <input
                        className={`${inputClass} mt-2 !py-1.5 !text-[15px]`}
                        placeholder="Short feedback for the team (sent without your name)"
                        value={r.feedback}
                        maxLength={140}
                        disabled={phase.closed}
                        onChange={(e) => react(s.id, { feedback: e.target.value })}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </Card>
        );
      })}

      {phase.closed && (
        <Card>
          <p className="font-bold">{state.submitted ? `You invested ${formatYen(submittedTotal)}.` : "You didn't send a portfolio this time."}</p>
          {phase.revealed ? (
            <Link href="/demo/results" className="mt-2 inline-block text-sm text-jva-text underline underline-offset-4">
              See the results
            </Link>
          ) : (
            <p className="mt-1 text-sm text-white/55">Results come at the reveal.</p>
          )}
        </Card>
      )}

      {phase.finalOpen && (
        <div className={`sticky ${STICKY_BOTTOM} z-20 pt-2`}>
          {justSent && !dirty && (
            <div className="mb-1 bg-[#0c0a10] [&>p]:mb-0">
              <Notice tone="success">
                Portfolio sent: {formatYen(submittedTotal)}
                {remaining > 0 ? `, ${formatYen(remaining)} kept` : ""}. You can change it until the round closes.
              </Notice>
            </div>
          )}
          <button type="button" className={`${buttonClass} shadow-[0_12px_30px_-8px_rgba(0,0,0,0.9)]`} disabled={!canSend} onClick={send}>
            {!dirty
                ? "Sent ✓"
                : state.mustUseAll && remaining > 0
                  ? `Invest your whole fund first (${formatYen(remaining)} left)`
                  : total === 0
                    ? "Add an amount to invest"
                    : state.submitted
                      ? "Update my portfolio"
                      : remaining > 0
                        ? `Invest ${formatYen(total)}, keep ${formatYen(remaining)}`
                        : "Invest"}
          </button>
        </div>
      )}
    </DemoPage>
  );
}
