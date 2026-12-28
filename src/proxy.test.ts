import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { proxy } from "./proxy";

const req = (path: string) => new NextRequest(new URL(path, "https://expo.example"));

describe("site closed after the Expo (proxy)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("answers attendee pages with the closed page unless SITE_OPEN=1", async () => {
    vi.stubEnv("SITE_OPEN", "");
    for (const path of ["/", "/register", "/launchpad", "/dashboard", "/stage", "/card?id=x", "/jva-logo-white.png"]) {
      const res = proxy(req(path));
      expect(res.status, path).toBe(410);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    expect(await proxy(req("/register")).text()).toContain("this site is closed");
  });

  it("keeps the password-protected /admin page and its files reachable", () => {
    vi.stubEnv("SITE_OPEN", "");
    for (const path of ["/admin", "/_next/static/chunks/app.js"]) {
      expect(proxy(req(path)).headers.get("x-middleware-next"), path).toBe("1");
    }
    // Only /admin itself, not a look-alike path.
    expect(proxy(req("/administrator")).status).toBe(410);
  });

  it("lets everything through when SITE_OPEN=1", () => {
    vi.stubEnv("SITE_OPEN", "1");
    const res = proxy(req("/register"));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });
});
