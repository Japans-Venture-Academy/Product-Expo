"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";

import { getCard, getCardQuestions, type CardQuestions, type CardView } from "@/actions/attendee";
import { CrewCard } from "@/components/card/CrewCard";
import { PageTopBar } from "@/components/PageTopBar";
import { Loading, Notice } from "@/components/ui";
import { useStoredToken } from "@/lib/identity";
import { fail, type ActionResult } from "@/lib/types";

// The page a QR card opens (/card?id=...). Anyone can see it, registered or
// not: it shows only what the owner chose to share. Links are built from
// validated values only (R3/D15). The card itself (a glass crew record
// floating in space) is src/components/card/CrewCard.tsx. Registered
// scanners also get the briefing: questions to ask this person.

// One screen, no page scroll: the card fills it and only its glass scrolls.
// No tab bar here (like the rooms in the rocket): the Exit sits bottom left.
function Shell({ children }: { children: ReactNode }) {
  const token = useStoredToken();
  return (
    <main className="app-page cc-page">
      <header className="relative z-10 mb-1 px-4">
        <PageTopBar />
      </header>
      {children}
      {/* The way out, like every room: back to the launch pad. Only for
          people with a profile: a stranger gets "Join here" on the card. */}
      {token && (
        <Link href="/launchpad" className="fb-exit cc-exit">
          <svg className="fb-exit-arrow" viewBox="0 0 4 7" aria-hidden="true" shapeRendering="crispEdges">
            <path d="M3 0h1v1H3zM2 1h2v1H2zM1 2h3v1H1zM0 3h4v1H0zM1 4h3v1H1zM2 5h2v1H2zM3 6h1v1H3z" />
          </svg>
          Exit
        </Link>
      )}
    </main>
  );
}

function ContactCard() {
  const id = useSearchParams().get("id") ?? "";
  const token = useStoredToken();
  const [result, setResult] = useState<{ id: string; card: ActionResult<CardView> } | null>(null);
  const [asked, setAsked] = useState<{ id: string; questions: CardQuestions } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCard(id)
      .catch(() => fail("SERVER_ERROR"))
      .then((card) => {
        if (!cancelled) setResult({ id, card });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Registered scanners also get questions to start a conversation. If this
  // phone's registration is gone, just leave them out: the card still works.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getCardQuestions(token, id)
      .catch(() => fail("SERVER_ERROR"))
      .then((r) => {
        if (!cancelled && r.ok) setAsked({ id, questions: r.data });
      });
    return () => {
      cancelled = true;
    };
  }, [token, id]);

  const loaded = result?.id === id ? result.card : null;
  const questions = asked?.id === id && token ? asked.questions : null;
  if (!loaded) return <Shell><Loading /></Shell>;
  if (!loaded.ok) return <Shell><Notice tone="error">{loaded.message}</Notice></Shell>;
  const card = loaded.data;

  return (
    <Shell>
      <CrewCard
        card={card}
        cardId={id}
        briefing={
          questions && questions.questions.length > 0
            ? { title: questions.isMe ? "What people may ask you" : `Questions to ask ${card.name}`, questions: questions.questions }
            : null
        }
        extra={
          token === null && (
            <p className="cc-join">
              At the Product Expo?{" "}
              <Link href="/register" className="cc-join-link">
                Join here
              </Link>
            </p>
          )
        }
      />
    </Shell>
  );
}

export default function CardPage() {
  // useSearchParams needs a Suspense boundary so the rest can be prerendered.
  return (
    <Suspense>
      <ContactCard />
    </Suspense>
  );
}
