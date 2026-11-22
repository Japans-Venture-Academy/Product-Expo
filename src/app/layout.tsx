import type { Metadata, Viewport } from "next";

import { AnnouncementOverlay } from "@/components/AnnouncementOverlay";
import { BottomNav } from "@/components/BottomNav";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { EventStateProvider } from "@/lib/useEventState";

import "./globals.css";

export const metadata: Metadata = {
  title: "JVA Product Expo",
  description: "Guess, invest and network at the JVA Product Expo",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4f46e5",
};

// One EventStateProvider for the whole app, so every page, the announcement
// pop-up and the connection banner share a single 3-second poll.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <EventStateProvider>
          <ConnectionBanner />
          {children}
          <BottomNav />
          <AnnouncementOverlay />
        </EventStateProvider>
      </body>
    </html>
  );
}
