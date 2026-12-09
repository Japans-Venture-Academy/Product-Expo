"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Loading } from "@/components/ui";
import { useStoredToken } from "@/lib/identity";

// The QR code opens this page: registered phones go to the rocket launch pad,
// new ones to registration. It doubles as the JVA splash screen.
export default function Home() {
  const token = useStoredToken();
  const router = useRouter();

  useEffect(() => {
    if (token === undefined) return;
    // The launch pad is a static page in public/, so it needs a full page load.
    if (token) window.location.replace("/rocket.html");
    else router.replace("/register");
  }, [token, router]);

  return (
    <main className="mx-auto flex min-h-[100svh] max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="rise flex flex-col items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/jva-logo-white.png" alt="" width={120} height={99} className="logo-glow h-auto w-28" />
        <p className="eyebrow mt-8">
          Japan&apos;s Venture Academy <span className="text-jva">×</span> Shibuya
        </p>
        <h1 className="title-dot mt-3 text-5xl font-black tracking-[-0.045em]">JVA Product Expo</h1>
        <div className="mt-8">
          <Loading />
        </div>
      </div>
    </main>
  );
}
