"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Loading } from "@/components/ui";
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
    <main className="mx-auto max-w-md px-4 pt-6">
      <h1 className="text-2xl font-bold">JVA Product Expo</h1>
      <div className="mt-4">
        <Loading />
      </div>
    </main>
  );
}
