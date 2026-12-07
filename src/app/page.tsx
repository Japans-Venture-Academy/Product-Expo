"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Hero, Loading } from "@/components/ui";
import { useStoredToken } from "@/lib/identity";

// The QR code opens this page: registered phones go to their dashboard,
// new ones to registration.
export default function Home() {
  const token = useStoredToken();
  const router = useRouter();

  useEffect(() => {
    if (token === undefined) return;
    router.replace(token ? "/dashboard" : "/register");
  }, [token, router]);

  return (
    <main className="mx-auto grid max-w-md justify-items-center px-4 pt-16">
      <h1 className="sr-only">JVA Product Expo</h1>
      <Hero />
      <Loading />
    </main>
  );
}
