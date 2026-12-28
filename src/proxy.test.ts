import { afterEach, describe, expect, it, vi } from "vitest";

import { proxy } from "./proxy";

describe("site closed after the Expo (proxy)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("answers every request with the closed page unless SITE_OPEN=1", async () => {
    vi.stubEnv("SITE_OPEN", "");
    const res = proxy();
    expect(res.status).toBe(410);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.text()).toContain("this site is closed");
  });

  it("lets requests through when SITE_OPEN=1", () => {
    vi.stubEnv("SITE_OPEN", "1");
    const res = proxy();
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });
});
