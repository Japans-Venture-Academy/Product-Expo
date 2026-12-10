"use client";

import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";

import { getQuizResults } from "@/actions/guess";
import { getMyWrap, type MyWrap } from "@/actions/invest";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery } from "@/lib/identity";
import type { WrapFact } from "@/lib/wrap";

import { buttonClass, secondaryButtonClass } from "./ui";

// "Your Expo Wrapped" on Exit Day: swipeable cards with facts about how you
// played (from getMyWrap), ending in a story-sized image to save or share.

const COLORS = ["#ff1a1a", "#a46bff", "#2ecc71", "#ff9f1c", "#3fa9ff", "#ff4d6d"];

type Revealed = Extract<MyWrap, { revealed: true }>;
type Score = { score: number; max: number; rank: number | null; of: number } | null;

export function Wrapped({ quizRevealed }: { quizRevealed: boolean }) {
  const { result } = useAttendeeQuery(getMyWrap);
  const { result: quiz } = useAttendeeQuery(getQuizResults, quizRevealed);
  if (!result?.ok || !result.data.revealed) return null; // the rest of Exit Day still shows
  const wrap = result.data;
  const q = quiz?.ok && quiz.data.revealed ? quiz.data : null;
  const score: Score = q ? { score: q.myScore, max: q.maxScore, rank: q.myRank, of: q.entrants } : null;

  return (
    <section aria-labelledby="wrapped-title" className="mb-2">
      <h2 id="wrapped-title" className="px-title mb-3 text-2xl">
        Your Expo Wrapped
      </h2>
      <ol className="px-wrap -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3" aria-label="Your night in facts">
        <li className="px-wrap-card" style={{ "--c": "#ff1a1a" } as CSSProperties}>
          <p className="eyebrow">Tonight</p>
          <p className="px-wrap-big px-wrap-big-sm">You were an investor.</p>
          <p className="px-wrap-line">
            {wrap.topPick
              ? `Your biggest bet: ${wrap.topPick.name}, with ${formatYen(wrap.topPick.amount)} of your ${formatYen(wrap.fund)} fund.`
              : "Swipe to see how you played."}
          </p>
          <p className="px-wrap-hint" aria-hidden="true">
            Swipe ›
          </p>
        </li>
        {wrap.facts.map((f, i) => (
          <FactCard key={f.id} fact={f} color={COLORS[(i + 1) % COLORS.length]} />
        ))}
      </ol>
      <div className="panel mt-1 p-4">
        <ShareCard wrap={wrap} score={score} />
      </div>
    </section>
  );
}

function FactCard({ fact, color }: { fact: WrapFact; color: string }) {
  return (
    <li className="px-wrap-card" style={{ "--c": color } as CSSProperties}>
      <p className="eyebrow">{fact.kicker}</p>
      <p className={`px-wrap-big ${fact.big.length > 6 ? "px-wrap-big-sm" : ""}`}>{fact.big}</p>
      <p className="px-wrap-line">{fact.line}</p>
    </li>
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
  await Promise.all(['600 80px "Pixelify Sans"', '400 40px "Silkscreen"', '700 40px "Silkscreen"'].map((f) => document.fonts.load(f).catch(() => [])));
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
  x.font = '700 34px "Silkscreen"';
  x.fillText("PRODUCT EXPO · 15.12.2026", 228, 100);

  x.fillStyle = "#fff";
  x.font = '600 88px "Pixelify Sans"';
  x.fillText(wrap.topPick ? "Tonight I backed" : "Tonight I was", 84, 210);
  x.fillStyle = "#38bdf8";
  const pick = wrap.topPick?.name ?? "an investor";
  fit(pick, "600", 150, '"Pixelify Sans"', W - 168);
  x.fillText(pick, 84, 310);
  x.fillStyle = "rgba(255,255,255,.78)";
  x.font = '500 44px "Pixelify Sans"';
  if (wrap.topPick) x.fillText(`${formatYen(wrap.topPick.amount)} of my ${formatYen(wrap.fund)} fund`, 88, 490);

  // score boxes
  let y = 580;
  if (score) {
    const box = (X: number, label: string, value: string, sub: string, color: string) => {
      panel(X, y, 440, 250, "rgba(8,6,12,.92)", "rgba(255,255,255,.18)");
      x.fillStyle = color;
      x.fillRect(X + 36, y + 40, 24, 24);
      x.fillStyle = "rgba(255,255,255,.7)";
      x.font = '400 30px "Silkscreen"';
      x.fillText(label, X + 76, y + 36);
      x.fillStyle = "#fff";
      x.font = '600 104px "Pixelify Sans"';
      x.fillText(value, X + 36, y + 84);
      x.fillStyle = "rgba(255,255,255,.6)";
      x.font = '500 30px "Pixelify Sans"';
      x.fillText(sub, X + 38, y + 200);
    };
    box(84, "RANK", score.rank ? `#${score.rank}` : "–", `of ${score.of} investors`, "#ff9f1c");
    box(556, "SCORE", `${score.score}/${score.max}`, "Deal Screening + recall", "#a46bff");
    y += 290;
  }
  // the first facts, as many as fit above the astronaut
  for (const [i, f] of wrap.facts.slice(0, score ? 2 : 3).entries()) {
    panel(84, y, 912, 170, "rgba(8,6,12,.92)", "rgba(255,255,255,.18)");
    x.fillStyle = COLORS[(i + 1) % COLORS.length];
    x.font = '600 72px "Pixelify Sans"';
    fit(f.big, "600", 72, '"Pixelify Sans"', 300);
    x.fillText(f.big, 124, y + 46);
    x.fillStyle = "rgba(255,255,255,.75)";
    x.font = '400 28px "Silkscreen"';
    x.fillText(f.kicker.toUpperCase(), 450, y + 56);
    x.fillStyle = "#fff";
    x.font = '500 34px "Pixelify Sans"';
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
  x.font = '600 48px "Pixelify Sans"';
  x.fillText("Come to the next", 340, ay + 40);
  x.fillText("JVA Expo with me!", 340, ay + 96);
  // red footer
  x.fillStyle = "#e91d1d";
  x.fillRect(0, 1720, W, 200);
  x.fillStyle = "#fff";
  x.font = '700 40px "Silkscreen"';
  x.fillText("JVA STARTUP BOOTCAMP", 84, 1780);
  x.fillStyle = "rgba(255,255,255,.85)";
  x.font = '500 34px "Pixelify Sans"';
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
      <p className="eyebrow">Share your night</p>
      <canvas ref={ref} width={1080} height={1920} className="px-wrap-canvas" role="img" aria-label="Your Expo Wrapped image" />
      <div className="mt-3 flex gap-2">
        {canShare && (
          <button type="button" className={`${secondaryButtonClass} flex-1`} onClick={share}>
            Share
          </button>
        )}
        <button type="button" className={`${buttonClass} flex-[2]`} onClick={save}>
          Save image
        </button>
      </div>
    </>
  );
}
