"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import { getBriefs, getMyInvestments, setInvestReason, submitInvestments } from "@/actions/invest";
import { FuelBay } from "@/components/fuelbay/FuelBay";
import { BriefSheet } from "@/components/fuelbay/BriefSheet";
import { TermSheet } from "@/components/fuelbay/TermSheet";
import { Notice, Page } from "@/components/ui";
import { INVEST_REASONS, type InvestReason } from "@/content/reasons";
import { TIMELINE } from "@/content/timeline";
import { STARTUPS } from "@/content/startups";
import { formatYen, INVEST_STEP, PROGRESS_POLL_MS } from "@/lib/constants";
import { briefsAvailable } from "@/lib/brief";
import { useAttendeeQuery, useResultHandler } from "@/lib/identity";
import { investedKey, signatureKey, writeStored } from "@/lib/storage";
import { browserClient } from "@/lib/supabase/browser";
import { useEventState, useVisiblePolling } from "@/lib/useEventState";

// When the timeline says investing starts (shown while it is still closed).
const INVEST_INDEX = TIMELINE.findIndex((t) => t.title.startsWith("Invest"));
const INVEST_TIME = TIMELINE[INVEST_INDEX]?.time ?? "later";
// The organizers have moved the timeline past "Invest in startups": it was open and has closed.
const investingPast = (now: number | null) => now !== null && INVEST_INDEX >= 0 && now > INVEST_INDEX;

// "¥350k" for the bonus line under the fund total.
function shortYen(amount: number): string {
  // ¥1.15M rather than ¥1,150k (steps are ¥50,000, so 2 decimals is exact)
  if (amount >= 1_000_000 && amount % 10_000 === 0) return `¥${amount / 1_000_000}M`;
  if (amount % 1_000 === 0) return `¥${(amount / 1_000).toLocaleString("en-US")}k`;
  return formatYen(amount);
}

// While investing is open, phones only see how many people have invested
// (F4): no per-startup amounts until the admin reveals the results. Read
// straight from the anon-readable investing_progress view every ~5s.
function useInvestorCount(enabled: boolean): number | null {
  const [count, setCount] = useState<number | null>(null);
  const load = useCallback(async () => {
    const { data, error } = await browserClient().from("investing_progress").select("investor_count").single();
    if (!error) setCount(data.investor_count ?? 0);
  }, []);
  useVisiblePolling(load, PROGRESS_POLL_MS, enabled);
  return count;
}

// How long the "saved" toast stays up. Matches the .toast-pop animation.
const TOAST_MS = 2600;

// A notice for the bar. Built out here so the React Compiler's purity check
// doesn't mistake tap handlers (reason chips, the term sheet) for render code.
function noticeOf(tone: "success" | "error", text: string) {
  return { tone, text, id: Date.now() };
}

// The date on the term sheet, e.g. "15 Dec 2026".
function todayLabel(): string {
  return new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// The Term Sheet is the rocket's fuel bay: each startup is a glass tank of
// its own colour of fuel. Tap a tank to read about the startup; the faders
// fill the tanks; the big red button invests.
export default function InvestPage() {
  const { state } = useEventState();
  // Refetch when a recall round closes: the personal budget grows (F3).
  const { token, result, reload } = useAttendeeQuery(getMyInvestments, state?.recall_closed.join(",") ?? null);
  const handle = useResultHandler();
  const investors = useInvestorCount(!!state?.investing_open);
  const [draft, setDraft] = useState<Record<string, number> | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string; id: number } | null>(null);
  // The term sheet (2026-12-11): the red button brings it up with the split
  // as it stood; signing it saves. null while it is closed.
  const [sheet, setSheet] = useState<{ amounts: Record<string, number>; date: string } | null>(null);
  const [sheetStatus, setSheetStatus] = useState<"idle" | "saving" | "signed">("idle");
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(0);
  const [infoId, setInfoId] = useState<string | null>(null);
  // The investment brief open on top of the info card (approved 2026-12-11).
  const [briefId, setBriefId] = useState<string | null>(null);
  // Briefs say what each startup does: the server sends them only once
  // guessing is closed and investing is open or revealed.
  const canBrief = state ? briefsAvailable(state) : null;
  const { result: briefResult } = useAttendeeQuery(getBriefs, canBrief);
  const briefs = canBrief && briefResult?.ok && briefResult.data.available ? briefResult.data.briefs : null;
  const [activeId, setActiveId] = useState<string | null>(null);
  // The −/+ buttons in the info card make the astronaut reach for that fader
  // for a moment, like dragging it does.
  const releaseRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(releaseRef.current), []);
  // "Why did you back them?" (one-tap reasons, approved 2026-12-11): the
  // startups it lists, with the amount put in, or null while it is closed.
  const [reasonsFor, setReasonsFor] = useState<Record<string, number> | null>(null);
  // Taps not yet reflected in the server's copy (null = cleared).
  const [reasonEdits, setReasonEdits] = useState<Record<string, InvestReason | null>>({});

  // "Saved" is a short toast: it fades out on its own. Errors stay until the
  // next change so people can read them.
  useEffect(() => {
    if (notice?.tone !== "success") return;
    const timer = setTimeout(() => setNotice((n) => (n?.id === notice.id ? null : n)), TOAST_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  // Escape closes the brief first, then the info card (or the reasons card).
  const overlayOpen = !!infoId || reasonsFor !== null || !!briefId;
  useEffect(() => {
    if (!overlayOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (briefId) return setBriefId(null);
      setInfoId(null);
      setReasonsFor(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [overlayOpen, briefId]);

  // While the fund and the event state load, show the bay itself with empty
  // tanks (not a plain page), so loading feels like walking into the room.
  // Same tree shape as below, so the canvas stays and the tanks just fill.
  if (!result || !state) {
    return (
      <>
        <FuelBay
          startups={STARTUPS.map((s) => ({ id: s.id, name: s.name, color: s.color, amount: 0, max: 0, locked: false }))}
          budget={0}
          step={INVEST_STEP}
          enabled={false}
          onChange={() => {}}
          onOpenInfo={() => {}}
          infoId={null}
          info={null}
          invest={{ shown: false, disabled: true, ready: false, label: "Invest", onPress: () => {} }}
          celebrate={0}
          activeId={null}
          onActive={() => {}}
          hud={
            <div className="fb-panel">
              <p className="fb-eyebrow">
                JVA <span className="text-jva-text">·</span> Fuel bay
              </p>
              <h1 className="title-dot fb-title mt-1">Term Sheet</h1>
              <p className="fb-small" role="status">
                Loading…
              </p>
            </div>
          }
          bar={
            <div className="fb-bar-row">
              <Link href="/launchpad" className="fb-exit">
                <svg className="fb-exit-arrow" viewBox="0 0 4 7" aria-hidden="true" shapeRendering="crispEdges">
                  <path d="M3 0h1v1H3zM2 1h2v1H2zM1 2h3v1H1zM0 3h4v1H0zM1 4h3v1H1zM2 5h2v1H2zM3 6h1v1H3z" />
                </svg>
                Exit
              </Link>
            </div>
          }
          lock={null}
        />
      </>
    );
  }
  if (!result.ok) return <Page title="Term Sheet"><Notice tone="error">{result.message}</Notice></Page>;

  // Personal budget from the server: ¥1M + Deal Screening bonus + recall bonus (F3).
  const { allocations, ownStartupId, budget, baseBudget, screening } = result.data;
  const screeningBonus = screening?.bonus ?? 0;
  const recallBonus = budget - baseBudget - screeningBonus;
  // "¥1M + ¥100k screening + ¥200k due-diligence bonus"
  const bonusParts = [
    screeningBonus > 0 && `${shortYen(screeningBonus)} screening`,
    recallBonus > 0 && `${shortYen(recallBonus)} due-diligence`,
  ].filter(Boolean);
  const amounts: Record<string, number> = draft ?? Object.fromEntries(STARTUPS.map((s) => [s.id, allocations[s.id] ?? 0]));
  const total = STARTUPS.reduce((sum, s) => sum + (amounts[s.id] ?? 0), 0);
  const remaining = budget - total;
  const open = state.investing_open;
  const revealed = state.investing_revealed;
  // The hook and facts would spoil Deal Screening, so they appear only once
  // investing opens.
  const showDetails = open || revealed;
  // My reasons: the server's copy plus taps still on their way.
  const myReasons: Record<string, InvestReason> = { ...result.data.reasons };
  for (const [id, reason] of Object.entries(reasonEdits)) {
    if (reason) myReasons[id] = reason;
    else delete myReasons[id];
  }
  // Startups I have saved money in (the reasons card lists these).
  const backedSaved = STARTUPS.filter((s) => s.id !== ownStartupId && (allocations[s.id] ?? 0) > 0);

  function setAmount(startupId: string, amount: number) {
    setDraft({ ...amounts, [startupId]: amount });
    setNotice(null);
  }

  // −/+ and "Fill the rest" in a tank's info card: the same change a fader
  // makes, without having to hit a few-pixel step with a thumb.
  function nudge(startupId: string, amount: number) {
    setAmount(startupId, Math.max(0, amount));
    setActiveId(startupId);
    clearTimeout(releaseRef.current);
    releaseRef.current = setTimeout(() => setActiveId(null), 900);
  }

  // The red button: bring up the term sheet with the split as it is now.
  function openSheet() {
    if (remaining !== 0 || sheet) return;
    setInfoId(null);
    setReasonsFor(null);
    setNotice(null);
    setSheetError(null);
    setSheetStatus("idle");
    setSheet({ amounts, date: todayLabel() });
  }

  // "Sign & invest": save the split on the sheet. The stamp lands on success;
  // on failure the sheet stays up with the reason, so they can try again.
  async function signAndInvest() {
    if (!token || !sheet || sheetStatus !== "idle") return;
    setSheetStatus("saving");
    setSheetError(null);
    try {
      const r = handle(await submitInvestments(token, sheet.amounts));
      if (r.ok) {
        setSheetStatus("signed");
        setDraft(null);
        // tells the bottom nav to stop pulsing the Invest tab
        writeStored(investedKey(state!.event_epoch), "1");
        reload();
        return;
      }
      setSheetError(r.message);
    } catch {
      setSheetError("Couldn't save. Please try again.");
    }
    setSheetStatus("idle");
  }

  // After the stamp: back to the bay, the tanks light up, and the
  // "Why did you back them?" card asks (optional, one tap per startup).
  function closeSheet() {
    const signed = sheetStatus === "signed";
    const backed = sheet
      ? Object.fromEntries(STARTUPS.filter((s) => s.id !== ownStartupId && (sheet.amounts[s.id] ?? 0) > 0).map((s) => [s.id, sheet.amounts[s.id]]))
      : {};
    setSheet(null);
    setSheetStatus("idle");
    setSheetError(null);
    if (!signed) return;
    setNotice(noticeOf("success", "Investments saved. Edit until investing closes."));
    setCelebrate((n) => n + 1);
    setReasonsFor(Object.keys(backed).length > 0 ? backed : null);
  }

  // One tap saves at once (like a Deal Screening pick); tapping the chosen
  // reason again clears it. On failure the chip goes back.
  async function pickReason(startupId: string, reason: InvestReason | null) {
    if (!token) return;
    const before = myReasons[startupId] ?? null;
    setReasonEdits((e) => ({ ...e, [startupId]: reason }));
    try {
      const r = handle(await setInvestReason(token, startupId, reason));
      if (!r.ok) {
        setReasonEdits((e) => ({ ...e, [startupId]: before }));
        setNotice(noticeOf("error", r.message));
      }
    } catch {
      setReasonEdits((e) => ({ ...e, [startupId]: before }));
      setNotice(noticeOf("error", "Couldn't save. Please try again."));
    }
  }

  function openReasons() {
    setInfoId(null);
    setReasonsFor(Object.fromEntries(backedSaved.map((s) => [s.id, allocations[s.id]])));
  }

  const hud = (
    <div className="fb-panel">
      <div className="flex items-center justify-between gap-2">
        <p className="fb-eyebrow">
          JVA <span className="text-jva-text">·</span> Fuel bay
        </p>
        {open && investors !== null && (
          <p className="fb-live" data-testid="investor-count">
            <span className="live-dot" aria-hidden="true" />
            {investors === 1 ? "1 person has invested" : `${investors} people have invested`}
          </p>
        )}
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <h1 className="title-dot fb-title">Term Sheet</h1>
        <p className="fb-fund" data-testid="fund-total">
          {formatYen(budget)}
        </p>
      </div>
      <p className="fb-small text-right">
        <span data-testid="fund-breakdown">
          {bonusParts.length > 0 ? `${[shortYen(baseBudget), ...bonusParts].join(" + ")} bonus` : `${shortYen(baseBudget)} simulated capital`}
        </span>
        <span className="fb-play"> · not real money</span>
      </p>
      {open && backedSaved.length > 0 ? (
        <p className="fb-small">
          Tap a tank to change.{" "}
          <button type="button" className="fb-link" onClick={openReasons}>
            Why did you back them? ({backedSaved.filter((s) => myReasons[s.id]).length}/{backedSaved.length})
          </button>
        </p>
      ) : open ? (
        <p className="fb-small">Tap a tank for info and −/+ buttons, or slide.</p>
      ) : revealed ? (
        <p className="fb-small">
          Investing is closed and the ranking is out!{" "}
          <Link href="/dashboard#results" className="fb-link">
            See results
          </Link>
        </p>
      ) : (
        <p className="fb-small">
          Investing opens at <span className="text-[#3dff8a]">{INVEST_TIME}</span>, after the pitches. Right answers in Deal Screening and the recall rounds grow your fund.
        </p>
      )}
    </div>
  );

  // "Why did you back them?": one row of reason chips per startup backed.
  const closeIcon = (
    <svg viewBox="0 0 7 7" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M0 0h1v1H0zM1 1h1v1H1zM2 2h1v1H2zM3 3h1v1H3zM4 4h1v1H4zM5 5h1v1H5zM6 6h1v1H6zM6 0h1v1H6zM5 1h1v1H5zM4 2h1v1H4zM2 4h1v1H2zM1 5h1v1H1zM0 6h1v1H0z" />
    </svg>
  );
  const why = open && reasonsFor !== null && (
    <div className="fb-info fb-why" role="dialog" aria-label="Why did you back them?" style={{ "--c": "#ffd34d" } as CSSProperties}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="fb-tag">Optional · one tap each</p>
          <h2 className="fb-info-name">Why did you back them?</h2>
        </div>
        <button type="button" className="fb-close" aria-label="Close" onClick={() => setReasonsFor(null)}>
          {closeIcon}
        </button>
      </div>
      <p className="fb-why-note">The founders get the totals after the event, never your name.</p>
      <ul className="fb-why-list">
        {STARTUPS.filter((s) => s.id in reasonsFor).map((s) => (
          <li key={s.id} style={{ "--c": s.color } as CSSProperties}>
            <p className="fb-why-name">
              <span>{s.name}</span>
              <span className="fb-why-amount">{formatYen(reasonsFor[s.id])}</span>
            </p>
            <div className="fb-chips" role="group" aria-label={`Why ${s.name}`}>
              {INVEST_REASONS.map((r) => {
                const on = myReasons[s.id] === r.id;
                return (
                  <button key={r.id} type="button" className="fb-chip" aria-pressed={on} onClick={() => pickReason(s.id, on ? null : r.id)}>
                    {r.label}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="fb-done" onClick={() => setReasonsFor(null)}>
        Done
      </button>
    </div>
  );

  const shown = STARTUPS.find((s) => s.id === infoId);
  const briefShown = STARTUPS.find((s) => s.id === briefId);
  const info = shown && (
    <div className="fb-info" role="dialog" aria-label={shown.name} style={{ "--c": shown.color } as CSSProperties}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="fb-tag">{shown.tag}</p>
          <h2 className="fb-info-name">{shown.name}</h2>
        </div>
        <button type="button" className="fb-close" aria-label="Close" onClick={() => setInfoId(null)}>
          {closeIcon}
        </button>
      </div>
      {showDetails ? (
        <>
          <p className="fb-info-hook">{shown.hook}</p>
          <ul className="fb-info-facts">
            {shown.facts.map((fact) => (
              <li key={fact}>
                <span aria-hidden="true" className="fb-info-bullet" />
                {fact}
              </li>
            ))}
          </ul>
          {briefs?.[shown.id] && (
            <button type="button" className="fb-brief-open" onClick={() => setBriefId(shown.id)}>
              Read the brief
            </button>
          )}
        </>
      ) : (
        <p className="fb-info-hook">What they do is a secret until investing opens.</p>
      )}
      {shown.id === ownStartupId ? (
        <p className="fb-info-foot">You can&apos;t invest in your own startup.</p>
      ) : (
        <div className="fb-info-foot">
          <p className="fb-info-amount">
            <span>In this tank</span>
            <b data-testid="info-amount">{formatYen(amounts[shown.id] ?? 0)}</b>
          </p>
          {open && (
            <>
              <div className="fb-steps">
                <button
                  type="button"
                  className="fb-step"
                  aria-label={`Take ${formatYen(INVEST_STEP)} out of ${shown.name}`}
                  disabled={(amounts[shown.id] ?? 0) <= 0}
                  onClick={() => nudge(shown.id, (amounts[shown.id] ?? 0) - INVEST_STEP)}
                >
                  <svg viewBox="0 0 7 7" aria-hidden="true" shapeRendering="crispEdges">
                    <path d="M0 3h7v1H0z" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="fb-step"
                  aria-label={`Add ${formatYen(INVEST_STEP)} to ${shown.name}`}
                  disabled={remaining <= 0}
                  onClick={() => nudge(shown.id, (amounts[shown.id] ?? 0) + Math.min(INVEST_STEP, remaining))}
                >
                  <svg viewBox="0 0 7 7" aria-hidden="true" shapeRendering="crispEdges">
                    <path d="M3 0h1v3h3v1H4v3H3V4H0V3h3z" />
                  </svg>
                </button>
                <button type="button" className="fb-fill" disabled={remaining <= 0} onClick={() => nudge(shown.id, (amounts[shown.id] ?? 0) + remaining)}>
                  {remaining > 0 ? `Fill the rest · ${shortYen(remaining)}` : "Whole fund used"}
                </button>
              </div>
              <p className="fb-steps-note">Each −/+ tap moves {formatYen(INVEST_STEP)}.</p>
            </>
          )}
        </div>
      )}
    </div>
  );

  const bar = (
    <div className="fb-bar-row">
      {notice && (
        <div key={notice.id} className={`fb-toast ${notice.tone === "success" ? "toast-pop [&>p]:truncate [&>p]:whitespace-nowrap [&>p]:text-[13px]" : ""}`}>
          <Notice tone={notice.tone}>{notice.text}</Notice>
        </div>
      )}
      {/* Why the red button is still locked, in words (it used to only look dimmed). */}
      {open && remaining > 0 && !notice && (
        <p className="fb-hint" data-testid="unlock-hint">
          <svg viewBox="0 0 7 8" aria-hidden="true" shapeRendering="crispEdges">
            <path d="M2 0h3v1H2zM1 1h1v2H1zM5 1h1v2H5zM0 3h7v5H0z" />
          </svg>
          <span>
            {total === 0 ? "Put all " : "Put the last "}
            <b>{formatYen(remaining)}</b> in the tanks to unlock <span className="fb-hint-key">Invest</span>
          </span>
        </p>
      )}
      {/* The way out: back to the launch pad, where the astronaut steps out of this door. */}
      <Link href="/launchpad" className="fb-exit">
        <svg className="fb-exit-arrow" viewBox="0 0 4 7" aria-hidden="true" shapeRendering="crispEdges">
          <path d="M3 0h1v1H3zM2 1h2v1H2zM1 2h3v1H1zM0 3h4v1H0zM1 4h3v1H1zM2 5h2v1H2zM3 6h1v1H3z" />
        </svg>
        Exit
      </Link>
      {open ? (
        <p className="fb-left" data-testid="left-to-invest">
          Left to invest <b>{formatYen(remaining)}</b>
        </p>
      ) : (
        <p className="fb-left">Investing is closed{revealed ? "" : " right now"}.</p>
      )}
    </div>
  );

  return (
    <>
      <FuelBay
        startups={STARTUPS.map((s) => ({
          id: s.id,
          name: s.name,
          color: s.color,
          amount: amounts[s.id] ?? 0,
          max: (amounts[s.id] ?? 0) + Math.max(0, remaining),
          locked: s.id === ownStartupId,
        }))}
        budget={budget}
        step={INVEST_STEP}
        enabled={open}
        onChange={setAmount}
        onOpenInfo={(id) => {
          setReasonsFor(null);
          setInfoId((cur) => (cur === id ? null : id));
        }}
        infoId={infoId}
        info={why || info}
        invest={{
          shown: open,
          disabled: remaining !== 0 || sheet !== null,
          ready: remaining === 0,
          label: "Invest",
          ariaLabel: remaining !== 0 ? "Allocate your whole fund to invest" : undefined,
          onPress: openSheet,
        }}
        celebrate={celebrate}
        activeId={activeId}
        onActive={setActiveId}
        hud={hud}
        bar={bar}
        lock={open ? null : { title: "Locked", sub: revealed || investingPast(state.timeline_now) ? "Investing is over" : `Opens at ${INVEST_TIME}` }}
      />
      {briefShown && briefs?.[briefShown.id] && (
        <BriefSheet
          name={briefShown.name}
          tag={briefShown.tag}
          color={briefShown.color}
          brief={briefs[briefShown.id]}
          onClose={() => setBriefId(null)}
        />
      )}
      {open && sheet && (
        <TermSheet
          investor={result.data.name}
          date={sheet.date}
          budget={budget}
          lines={STARTUPS.filter((s) => (sheet.amounts[s.id] ?? 0) > 0).map((s) => ({ id: s.id, name: s.name, color: s.color, amount: sheet.amounts[s.id] }))}
          storageKey={signatureKey(state.event_epoch)}
          status={sheetStatus}
          error={sheetError}
          onSign={() => void signAndInvest()}
          onCancel={closeSheet}
          onContinue={closeSheet}
        />
      )}
    </>
  );
}
