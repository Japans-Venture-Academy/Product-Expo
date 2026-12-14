"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import { getQuizResults } from "@/actions/guess";
import { getMyWrap, type MyWrap } from "@/actions/invest";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery } from "@/lib/identity";
import { BADGE_STAMPS, STAMPS } from "@/lib/stamps";
import type { WrapFact } from "@/lib/wrap";

import { StampDisc } from "./Stamps";
import { WrappedStory, type Slide } from "./WrappedStory";

// "Your Expo Wrapped" on Exit Day (the badge page's Results tab): facts about
// how you played (from getMyWrap): your investor type, how you compare with
// the room, your stamps (the full badge). A button plays them as full-screen
// stories; beside the story-sized image to save or share. (The cards used to
// swipe on the page too; left out on 2026-12-12 to keep the screen calm.)

const COLORS = ["#ff1a1a", "#a46bff", "#2ecc71", "#ff9f1c", "#3fa9ff", "#ff4d6d"];
const GOLD = "#ffd84a";

type Revealed = Extract<MyWrap, { revealed: true }>;
type Score = { score: number; max: number; rank: number | null; of: number } | null;

// The full badge's stamps that count, plus a bonus stamp (Sharp Eye) once earned.
const badgeCount = (earned: readonly string[]) => BADGE_STAMPS.filter((s) => earned.includes(s.id)).length;
const shownStamps = (earned: readonly string[]) => STAMPS.filter((s) => !s.bonus || earned.includes(s.id));

function StampRow({ earned }: { earned: readonly string[] }) {
  return (
    <span className="ws-stamps" aria-label={`${badgeCount(earned)} of ${BADGE_STAMPS.length} stamps`}>
      {shownStamps(earned).map((s) => (
        <StampDisc key={s.id} id={s.id} got={earned.includes(s.id)} color={s.color} />
      ))}
    </span>
  );
}

function slidesFor(wrap: Revealed, score: Score): Slide[] {
  const slides: Slide[] = [
    {
      key: "intro",
      color: wrap.topPick?.color ?? COLORS[0],
      kicker: "Tonight",
      big: "You were an investor.",
      line: wrap.topPick
        ? `Your biggest bet: ${wrap.topPick.name}, with ${formatYen(wrap.topPick.amount)} of your ${formatYen(wrap.fund)} fund.`
        : "Here's how you played.",
    },
  ];
  if (wrap.persona)
    slides.push({
      key: "persona",
      color: wrap.topPick?.color ?? COLORS[1],
      kicker: "Your investor type",
      big: wrap.persona.title,
      line: wrap.persona.line,
      extra: wrap.persona.trait && <span className="ws-chip">{wrap.persona.trait}</span>,
    });
  wrap.facts.forEach((f, i) => slides.push({ key: f.id, color: COLORS[(i + 1) % COLORS.length], kicker: f.kicker, big: f.big, line: f.line }));

  const got = badgeCount(wrap.stamps.earned);
  const full = got === BADGE_STAMPS.length;
  const missed = BADGE_STAMPS.filter((s) => !wrap.stamps.earned.includes(s.id)).map((s) => s.name);
  const sharp = wrap.stamps.earned.includes("sharpeye");
  slides.push({
    key: "stamps",
    color: full ? GOLD : "#3fa9ff",
    kicker: full ? "Full badge" : "Your stamps",
    big: full ? `${got}/${got}!` : `${got}/${BADGE_STAMPS.length}`,
    line: full
      ? `You collected every stamp tonight. Only ${wrap.stamps.fullPct}% of the room did.`
      : `stamps collected. ${missed.length <= 2 ? `So close: you missed ${missed.join(" and ")}.` : `${wrap.stamps.fullPct}% of the room got the full badge.`}`,
    extra: (
      <>
        <StampRow earned={wrap.stamps.earned} />
        {sharp && <span className="ws-chip">+ Sharp Eye: every Deal Screening answer right</span>}
      </>
    ),
    party: full,
  });
  if (score?.rank)
    slides.push({
      key: "score",
      color: "#ff9f1c",
      kicker: "Deal Screening + recall",
      big: `#${score.rank}`,
      line: `of ${score.of} ${score.of === 1 ? "investor" : "investors"}, with ${score.score}/${score.max} points.${score.rank === 1 ? " Top Deal Screener!" : ""}`,
    });
  return slides;
}

export type WrapView = { wrap: Revealed; score: Score; slides: Slide[] };

/**
 * This phone's Wrapped, loaded on mount (getMyWrap, plus the Deal Screening
 * score once the quiz is revealed): null while loading, "none" when there is
 * nothing to show (investing isn't revealed yet, or the call failed).
 * Used by the dashboard's Results tab and by the launch pad's lift-off.
 */
export function useWrap(quizRevealed: boolean): WrapView | "none" | null {
  const { result } = useAttendeeQuery(getMyWrap);
  const { result: quiz } = useAttendeeQuery(getQuizResults, quizRevealed);
  // the same object until a result changes (the launch pad hands it up through an effect)
  return useMemo(() => {
    if (!result || (quizRevealed && !quiz)) return null;
    if (!result.ok || !result.data.revealed) return "none";
    const wrap = result.data;
    const q = quiz?.ok && quiz.data.revealed ? quiz.data : null;
    const score: Score = q ? { score: q.myScore, max: q.maxScore, rank: q.myRank, of: q.entrants } : null;
    return { wrap, score, slides: slidesFor(wrap, score) };
  }, [result, quiz, quizRevealed]);
}

export function Wrapped({ quizRevealed }: { quizRevealed: boolean }) {
  const view = useWrap(quizRevealed);
  const [playing, setPlaying] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);
  const loaded = !!view && view !== "none";
  // "Get my share image" at the end of the launch pad's stories opens /dashboard#share.
  useEffect(() => {
    if (loaded && window.location.hash === "#share") shareRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [loaded]);
  if (!view || view === "none") return null; // the rest of Exit Day still shows
  const { wrap, score, slides } = view;

  return (
    <section aria-labelledby="wrapped-title">
      <h2 id="wrapped-title" className="ck-sec">
        Your Expo Wrapped
      </h2>
      <button type="button" className="ws-cover" style={{ "--c": wrap.topPick?.color ?? COLORS[0] } as CSSProperties} onClick={() => setPlaying(true)}>
        <span className="ws-cover-play" aria-hidden="true">
          ▶
        </span>
        <span>
          <b>Play your Wrapped</b>
          <small>{wrap.persona ? `${wrap.persona.title} · ${badgeCount(wrap.stamps.earned)}/${BADGE_STAMPS.length} stamps` : "Your night in stories"}</small>
        </span>
      </button>
      <div ref={shareRef} className="ck-share">
        <ShareCard wrap={wrap} score={score} />
      </div>
      {/* On the body, not in the cockpit's screen: the screen clips what is inside it. */}
      {playing &&
        createPortal(
          <WrappedStory
            slides={slides}
            onClose={() => setPlaying(false)}
            onShare={() => {
              setPlaying(false);
              shareRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          />,
          document.body,
        )}
    </section>
  );
}

/* ---------- the share image: 1080×1920, the size of a phone story ---------- */

// the short line under each fact's label on the image
const FACT_SUB: Record<WrapFact["id"], string> = {
  decisive: "more decisive than the room",
  balanced: "more diversified than the room",
  winner: "the Audience Award winner",
  contrarian: "my contrarian top pick",
  crowd: "shared my top pick",
  speed: "faster than the room",
  early: "joined before the room",
  asked: "questions to the founders",
};

const ASTRO = ["..www..", ".wwwww.", ".wwvvv.", ".wwvvV.", "kwwwww.", "kwwrww.", "kwwwSw.", "..ww...", "..ww...", "..wS...", "..gg..."];
const ASTRO_COL: Record<string, string> = { w: "#f4f6ff", S: "#b6bad6", k: "#8a8fae", v: "#1d2a5e", V: "#7ff6ff", r: "#e91d1d", g: "#5a5f7a" };

async function drawCard(cv: HTMLCanvasElement, wrap: Revealed, score: Score) {
  // the same title and label fonts the page uses (globals.css --font-pixel / --font-label)
  const root = getComputedStyle(document.documentElement);
  const PX = root.getPropertyValue("--font-pixel").trim() || '"Space Grotesk"';
  const LB = root.getPropertyValue("--font-label").trim() || '"Space Mono"';
  await Promise.all([`600 80px ${PX}`, `400 40px ${LB}`, `700 40px ${LB}`].map((f) => document.fonts.load(f).catch(() => [])));
  const logo = new Image();
  logo.src = "/jva-logo-white.png";
  await logo.decode().catch(() => {});
  const x = cv.getContext("2d");
  if (!x) return;
  const W = 1080,
    H = 1920;
  // red JVA sky
  const g = x.createRadialGradient(380, 560, 40, 540, 900, 1300);
  g.addColorStop(0, "#7a0e0e");
  g.addColorStop(0.45, "#2a0505");
  g.addColorStop(1, "#000");
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  let s = 7;
  for (let i = 0; i < 140; i++) {
    s = (s * 16807) % 2147483647;
    const px = s % W;
    s = (s * 16807) % 2147483647;
    const py = s % H;
    x.fillStyle = i % 5 ? "rgba(255,196,184,.5)" : "#fff";
    const z = i % 7 ? 6 : 12;
    x.fillRect(px - (px % 6), py - (py % 6), z, z);
  }
  // pixel panel with stepped corners
  const panel = (X: number, Y: number, w: number, h: number, fill: string, edge: string) => {
    const u = 6;
    x.fillStyle = edge;
    x.fillRect(X + 2 * u, Y, w - 4 * u, h);
    x.fillRect(X, Y + 2 * u, w, h - 4 * u);
    x.fillRect(X + u, Y + u, w - 2 * u, h - 2 * u);
    x.fillStyle = fill;
    x.fillRect(X + 2 * u, Y + u, w - 4 * u, h - 2 * u);
    x.fillRect(X + u, Y + 2 * u, w - 2 * u, h - 4 * u);
  };
  // fit text to a width by shrinking the font
  const fit = (text: string, weight: string, size: number, family: string, maxW: number) => {
    let z = size;
    do {
      x.font = `${weight} ${z}px ${family}`;
      z -= 4;
    } while (x.measureText(text).width > maxW && z > 24);
  };
  x.textBaseline = "top";
  if (logo.naturalWidth) x.drawImage(logo, 84, 64, 116, 96);
  x.fillStyle = "#ff5a4a";
  x.font = `700 34px ${LB}`;
  x.fillText("PRODUCT EXPO · 15.12.2026", 228, 100);

  x.fillStyle = "#fff";
  x.font = `600 88px ${PX}`;
  x.fillText(wrap.topPick ? "Tonight I backed" : "Tonight I was", 84, 210);
  x.fillStyle = "#38bdf8";
  const pick = wrap.topPick?.name ?? "an investor";
  fit(pick, "600", 150, PX, W - 168);
  x.fillText(pick, 84, 310);
  x.fillStyle = "rgba(255,255,255,.78)";
  x.font = `500 44px ${PX}`;
  if (wrap.topPick) x.fillText(`${formatYen(wrap.topPick.amount)} of my ${formatYen(wrap.fund)} fund`, 88, 490);

  // score boxes
  let y = 580;
  if (score) {
    const box = (X: number, label: string, value: string, sub: string, color: string) => {
      panel(X, y, 440, 250, "rgba(8,6,12,.92)", "rgba(255,255,255,.18)");
      x.fillStyle = color;
      x.fillRect(X + 36, y + 40, 24, 24);
      x.fillStyle = "rgba(255,255,255,.7)";
      x.font = `400 30px ${LB}`;
      x.fillText(label, X + 76, y + 36);
      x.fillStyle = "#fff";
      x.font = `600 104px ${PX}`;
      x.fillText(value, X + 36, y + 84);
      x.fillStyle = "rgba(255,255,255,.6)";
      x.font = `500 30px ${PX}`;
      x.fillText(sub, X + 38, y + 200);
    };
    box(84, "RANK", score.rank ? `#${score.rank}` : "–", `of ${score.of} ${score.of === 1 ? "investor" : "investors"}`, "#ff9f1c");
    box(556, "SCORE", `${score.score}/${score.max}`, "Deal Screening + recall", "#a46bff");
    y += 290;
  }
  // my investor type
  let room = score ? 3 : 4; // panels (type, stamps, facts) that fit above the astronaut
  if (wrap.persona) {
    panel(84, y, 912, 170, "rgba(8,6,12,.92)", "rgba(255,255,255,.18)");
    x.fillStyle = "rgba(255,255,255,.7)";
    x.font = `400 28px ${LB}`;
    x.fillText("MY INVESTOR TYPE", 124, y + 34);
    x.fillStyle = wrap.topPick?.color ?? "#38bdf8";
    fit(wrap.persona.title, "600", 76, PX, 820);
    x.fillText(wrap.persona.title, 124, y + 76);
    y += 200;
    room--;
  }
  // the stamp row: gold when every stamp is in (the full badge)
  {
    const got = badgeCount(wrap.stamps.earned);
    const full = got === BADGE_STAMPS.length;
    const row = shownStamps(wrap.stamps.earned);
    const step = row.length > 6 ? 68 : 78; // a 7th disc (Sharp Eye) still fits before the text
    const k = step / 78;
    panel(84, y, 912, 150, full ? "#2a2104" : "rgba(8,6,12,.92)", full ? GOLD : "rgba(255,255,255,.18)");
    row.forEach((st, i) => {
      const has = wrap.stamps.earned.includes(st.id);
      const X = 124 + i * step,
        Y = y + 39 + (36 - 36 * k);
      x.fillStyle = has ? st.color : "rgba(255,255,255,.12)";
      x.fillRect(X + 12 * k, Y, 48 * k, 72 * k);
      x.fillRect(X, Y + 12 * k, 72 * k, 48 * k);
      x.fillRect(X + 6 * k, Y + 6 * k, 60 * k, 60 * k);
    });
    x.fillStyle = full ? GOLD : "#fff";
    x.font = `700 40px ${LB}`;
    x.fillText(full ? "FULL" : `${got}/${BADGE_STAMPS.length}`, 612, y + 36);
    x.fillText(full ? "BADGE" : "STAMPS", 612, y + 82);
    y += 180;
    room--;
  }
  // the first facts, as many as fit above the astronaut
  for (const [i, f] of wrap.facts.slice(0, Math.max(0, room)).entries()) {
    panel(84, y, 912, 170, "rgba(8,6,12,.92)", "rgba(255,255,255,.18)");
    x.fillStyle = COLORS[(i + 1) % COLORS.length];
    x.font = `600 72px ${PX}`;
    fit(f.big, "600", 72, PX, 300);
    x.fillText(f.big, 124, y + 46);
    x.fillStyle = "rgba(255,255,255,.75)";
    x.font = `400 28px ${LB}`;
    x.fillText(f.kicker.toUpperCase(), 450, y + 56);
    x.fillStyle = "#fff";
    x.font = `500 34px ${PX}`;
    x.fillText(FACT_SUB[f.id], 450, y + 100);
    y += 200;
  }
  // astronaut + lavender bubble
  const ay = y + 30;
  for (const [r, row] of ASTRO.entries())
    for (const [c, ch] of [...row].entries())
      if (ch !== ".") {
        x.fillStyle = ASTRO_COL[ch];
        x.fillRect(120 + c * 16, ay + r * 16, 16, 16);
      }
  panel(300, ay + 10, 700, 150, "#e6e0f8", "#9b91c4");
  x.fillStyle = "#2b2547";
  x.font = `600 48px ${PX}`;
  x.fillText("Come to the next", 340, ay + 40);
  x.fillText("JVA Expo with me!", 340, ay + 96);
  // red footer
  x.fillStyle = "#e91d1d";
  x.fillRect(0, 1720, W, 200);
  x.fillStyle = "#fff";
  x.font = `700 40px ${LB}`;
  x.fillText("JVA STARTUP BOOTCAMP", 84, 1780);
  x.fillStyle = "rgba(255,255,255,.85)";
  x.font = `500 34px ${PX}`;
  x.fillText("Product Expo · Shibuya", 84, 1840);
}

const noop = () => () => {};

function ShareCard({ wrap, score }: { wrap: Revealed; score: Score }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // The share sheet exists only on phones; the server renders without it.
  const canShare = useSyncExternalStore(
    noop,
    () => typeof navigator.share === "function",
    () => false,
  );
  useEffect(() => {
    const cv = ref.current;
    if (cv) void drawCard(cv, wrap, score);
  }, [wrap, score]);

  const save = () => {
    const a = document.createElement("a");
    a.download = "jva-expo-wrapped.png";
    a.href = ref.current!.toDataURL("image/png");
    a.click();
  };
  const share = () =>
    ref.current!.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "jva-expo-wrapped.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "JVA Product Expo" }).catch(() => {});
      else save();
    });

  return (
    <>
      <canvas ref={ref} width={1080} height={1920} className="ck-share-img" role="img" aria-label="Your Expo Wrapped image" />
      <div className="ck-share-side">
        <p className="ck-label">Share your night</p>
        <p className="ck-text">A story-sized image of your night.</p>
        <button type="button" className="ck-btn ck-btn-hot" onClick={save}>
          Save image
        </button>
        {canShare && (
          <button type="button" className="ck-btn" onClick={share}>
            Share
          </button>
        )}
      </div>
    </>
  );
}
