"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { getCard, getCardQuestions, type CardQuestions, type CardView } from "@/actions/attendee";
import { buttonClass, Card, linkClass, Loading, mutedClass, Notice, Page, secondaryButtonClass } from "@/components/ui";
import { useStoredToken } from "@/lib/identity";
import { fail, type ActionResult } from "@/lib/types";
import { instagramUrl } from "@/lib/validation";

// The page a QR card opens (/card?id=...). Anyone can see it, registered or
// not: it shows only what the owner chose to share. Links are built from
// validated values only (R3/D15).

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
  if (!loaded) return <Page title="Contact card"><Loading /></Page>;
  if (!loaded.ok) return <Page title="Contact card"><Notice tone="error">{loaded.message}</Notice></Page>;
  const card = loaded.data;

  return (
    <Page title={card.name}>
      <Card>
        <p className="eyebrow">Met at the Expo</p>
        <p className="mt-2 text-sm capitalize text-white/85">
          <span className="font-bold text-jva-text">{card.role}</span>
          {card.organization ? ` · ${card.organization}` : ""}
          {card.startupName ? ` · pitching with ${card.startupName}` : ""}
        </p>
        {card.intro && <p className="mt-1.5 text-sm italic text-white/80">“{card.intro}”</p>}

        {card.linkedin || card.instagram ? (
          <div className="mt-5 flex flex-col gap-2.5">
            {card.linkedin && (
              <a href={card.linkedin} target="_blank" rel="noopener noreferrer" className={buttonClass}>
                LinkedIn
              </a>
            )}
            {card.instagram && (
              <a href={instagramUrl(card.instagram)} target="_blank" rel="noopener noreferrer" className={`${secondaryButtonClass} min-h-12 w-full text-base`}>
                Instagram @{card.instagram}
              </a>
            )}
          </div>
        ) : (
          <p className={`mt-4 text-sm ${mutedClass}`}>{card.name} hasn&apos;t shared any social links.</p>
        )}
      </Card>

      {questions && questions.questions.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold">{questions.isMe ? "What people may ask you" : `Questions to ask ${card.name}`}</h2>
          <ol className="mt-3 space-y-2.5 text-[15px] leading-snug text-white/85">
            {questions.questions.map((q, i) => (
              <li key={q} className="flex gap-2.5">
                <span aria-hidden="true" className="font-bold text-jva-text">
                  {i + 1}.
                </span>
                {q}
              </li>
            ))}
          </ol>
        </Card>
      )}

      {token === null && (
        <p className={`mt-6 text-center text-sm ${mutedClass}`}>
          At the Product Expo?{" "}
          <Link href="/register" className={linkClass}>
            Join here
          </Link>
        </p>
      )}
    </Page>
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
