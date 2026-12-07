import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { AnnouncementOverlay } from "@/components/AnnouncementOverlay";
import { Backdrop } from "@/components/Backdrop";
import { BottomNav } from "@/components/BottomNav";
import { TopBar } from "@/components/TopBar";
import { EventStateProvider } from "@/lib/useEventState";

import "./globals.css";

// Satoshi, the JVA website's typeface (free for commercial use, from
// Fontshare). The files live in src/app/fonts and are served from our own
// domain: phones never fetch fonts from elsewhere, so a slow venue wifi
// can't block the text.
const satoshi = localFont({
  src: [
    { path: "./fonts/Satoshi-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Satoshi-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/Satoshi-700.woff2", weight: "700", style: "normal" },
    { path: "./fonts/Satoshi-900.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-satoshi",
  display: "swap",
});

export const metadata: Metadata = {
  title: "JVA Product Expo",
  description: "Screen the deals, invest your fund and network at the JVA Product Expo",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a0a0f",
};

// One EventStateProvider for the whole app, so every page, the announcement
// pop-up and the connection banner share a single 3-second poll.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={satoshi.variable}>
      <body className="min-h-screen bg-ink font-sans text-fg antialiased">
        <Backdrop />
        <EventStateProvider>
          <TopBar />
          {children}
          <BottomNav />
          <AnnouncementOverlay />
        </EventStateProvider>
      </body>
    </html>
  );
}
