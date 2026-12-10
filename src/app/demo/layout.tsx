import type { Metadata } from "next";

import { DemoNav } from "./_components/kit";
import { DemoProvider } from "./_lib/store";

// DEMO ONLY: a clickable demo of the product feedback (Dec 2026), on top of the
// rocket branch. Everything lives in src/app/demo/ and in this phone's
// localStorage: no server action, no database table, no change to real pages.
// To remove it, delete the src/app/demo/ folder.

export const metadata: Metadata = { title: "Feedback demo · JVA Product Expo" };

export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <DemoProvider>
      {/* DemoNav adds .demo-mode to <html> only while a demo page is showing */}
      <style>{`.demo-mode nav[aria-label="Main"]{display:none}`}</style>
      {children}
      <DemoNav />
    </DemoProvider>
  );
}
