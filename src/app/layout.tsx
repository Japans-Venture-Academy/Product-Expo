import type { Metadata, Viewport } from "next";

import { AnnouncementOverlay } from "@/components/AnnouncementOverlay";
import { BottomNav } from "@/components/BottomNav";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { QaAlert } from "@/components/QaAlert";
import { EventStateProvider } from "@/lib/useEventState";

import "./globals.css";

export const metadata: Metadata = {
  title: "JVA Product Expo",
  description: "Guess, invest and network at the JVA Product Expo",
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a0a0f",
  colorScheme: "dark",
};

// One EventStateProvider for the whole app, so every page, the announcement
// pop-up and the connection banner share a single 3-second poll.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <head>
        {/* Satoshi, the JVA brand typeface (same source as the event site). */}
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900,401,501&display=swap" />
        {/* Space Grotesk (titles and speech) and Space Mono (labels and buttons). */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400..700&family=Space+Mono:wght@400;700&display=swap"
        />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-white antialiased">
        {/* Fixed JVA backdrop: red swirl, vignette and starfield (CSS only). */}
        <div className="backdrop" aria-hidden="true">
          <div className="backdrop__swirl" />
          <div className="backdrop__vignette" />
          <div className="backdrop__stars" />
        </div>
        <EventStateProvider>
          <ConnectionBanner />
          {children}
          <BottomNav />
          <QaAlert />
          <AnnouncementOverlay />
        </EventStateProvider>
      </body>
    </html>
  );
}
