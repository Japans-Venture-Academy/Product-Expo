"use client";

import { closeRecallRound, openRecallRound, postAnnouncement, setCurrentPitch, setPhase, setTimeline } from "@/actions/admin";
import { buttonClass, Card, faintClass, mutedClass, secondaryButtonClass } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { TIMELINE } from "@/content/timeline";
import { remoteStepIndex, remoteSteps, type Op } from "@/lib/remote";
import { ok, type ActionResult, type EventState } from "@/lib/types";

const STEPS = remoteSteps(STARTUPS, TIMELINE);

// Each Op is one existing admin action (each checks the admin cookie and the
// phase rules on the server). A step stops at the first refusal.
function runOp(op: Op): Promise<ActionResult<unknown>> {
  switch (op.kind) {
    case "phase":
      return setPhase(op.flag, op.value);
    case "pitch":
      return setCurrentPitch(op.startupId);
    case "recall-open":
      return openRecallRound(op.startupId);
    case "recall-close":
      return closeRecallRound();
    case "announce":
      return postAnnouncement(op.text);
    case "timeline":
      return setTimeline(op.index);
  }
}

async function runOps(ops: Op[]): Promise<ActionResult<unknown>> {
  for (const op of ops) {
    const r = await runOp(op);
    if (!r.ok) return r;
  }
  return ok(null);
}

export function HostRemote({
  state,
  busy,
  run,
}: {
  state: EventState;
  busy: boolean;
  run: (fn: () => Promise<ActionResult<unknown>>, success?: string) => Promise<void>;
}) {
  const index = remoteStepIndex(state, STARTUPS, TIMELINE);
  const now = STEPS[index];
  const next = STEPS[index + 1];
  const previous = STEPS[index - 1];

  function forward() {
    if (!next) return;
    if (next.confirm && !window.confirm(next.confirm)) return;
    void run(() => runOps(next.do), `Now: ${next.label}`);
  }

  function back() {
    if (!now.undo || !previous) return;
    if (!window.confirm(`Undo "${now.label}" and go back to "${previous.label}"?`)) return;
    void run(() => runOps(now.undo!), `Back to: ${previous.label}`);
  }

  return (
    <Card live={index > 0 && index < STEPS.length - 1}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">Host remote</h2>
        <span className={`text-xs tabular-nums ${faintClass}`}>
          Step {index + 1} / {STEPS.length}
        </span>
      </div>
      <p className={`mt-2 text-xs uppercase tracking-wide ${faintClass}`}>Now</p>
      <p className="text-base font-semibold" data-testid="remote-now">
        {now.label}
      </p>
      {next ? (
        <p className={`mt-2 text-sm ${mutedClass}`}>
          <span className="font-semibold text-white/85">Next: {next.label}.</span> {next.detail}
        </p>
      ) : (
        <p className={`mt-2 text-sm ${mutedClass}`}>That&apos;s the whole run of show.</p>
      )}
      <div className="mt-3 flex items-stretch gap-2">
        <button type="button" aria-label="Undo last step" className={secondaryButtonClass} disabled={busy || !now.undo} onClick={back}>
          ◀ Undo
        </button>
        <button type="button" aria-label="Next step" className={`${buttonClass} flex-1`} disabled={busy || !next} onClick={forward}>
          ▶ {next ? next.label : "Done"}
        </button>
      </div>
      {!now.undo && now.noUndo && <p className={`mt-2 text-xs ${faintClass}`}>{now.noUndo}</p>}
      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-white/75">All steps</summary>
        <ol className="mt-2 space-y-1 text-sm">
          {STEPS.map((s, i) => (
            <li key={s.label} className={i === index ? "font-semibold text-white" : i < index ? "text-white/40" : "text-white/70"}>
              {i < index ? "✓" : i === index ? "▸" : "·"} {s.label}
            </li>
          ))}
        </ol>
      </details>
      <p className={`mt-3 text-xs ${faintClass}`}>
        Follows the run of show, teams in this order: {STARTUPS.map((s) => s.name).join(" → ")}. It reads the live event state, so the switches
        below still work for anything off-script and the remote follows them.
      </p>
    </Card>
  );
}
