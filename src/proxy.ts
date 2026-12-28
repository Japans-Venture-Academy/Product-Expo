import { NextResponse } from "next/server";

// The Expo ran on 15 Dec 2026. After it, the site is closed: every request
// (pages, server actions, static files) gets the short "closed" page below,
// so old QR codes and links lead nowhere. Nothing is deleted.
//
// To open the site again (local work, CI, a future event), set SITE_OPEN=1
// in .env.local or in the Vercel project's environment variables and restart
// or redeploy.

const CLOSED_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>JVA Product Expo</title>
<style>
  body { margin: 0; min-height: 100svh; display: grid; place-items: center;
         background: #0b0b0f; color: #f4f1ea; font: 16px/1.5 system-ui, sans-serif; text-align: center; }
  main { padding: 24px; max-width: 28rem; }
  h1 { font-size: 1.75rem; margin: 0 0 12px; }
  p { margin: 0; color: #b9b4aa; }
</style>
</head>
<body>
<main>
  <h1>JVA Product Expo</h1>
  <p>The Expo has ended and this site is closed. Thanks for joining us.</p>
</main>
</body>
</html>`;

export function isSiteOpen(): boolean {
  return process.env.SITE_OPEN === "1";
}

export function proxy() {
  if (isSiteOpen()) return NextResponse.next();
  return new NextResponse(CLOSED_PAGE, {
    status: 410,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}
