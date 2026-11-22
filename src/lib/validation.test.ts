import { describe, expect, it } from "vitest";

import { instagramUrl, normalizeInstagram, normalizeLinkedIn, validateRegistration } from "@/lib/validation";

describe("normalizeInstagram", () => {
  it("strips a leading @ and keeps a valid handle", () => {
    expect(normalizeInstagram("  @jva.tokyo ")).toEqual({ ok: true, value: "jva.tokyo" });
  });

  it("treats empty input (or a lone @) as no handle", () => {
    expect(normalizeInstagram("   ")).toEqual({ ok: true, value: null });
    expect(normalizeInstagram("@")).toEqual({ ok: true, value: null });
  });

  it.each(["javascript:alert(1)", "https://instagram.com/x", "has space", "a".repeat(31)])(
    "rejects %s",
    (input) => {
      expect(normalizeInstagram(input).ok).toBe(false);
    },
  );

  it("builds the profile link itself", () => {
    expect(instagramUrl("jva.tokyo")).toBe("https://instagram.com/jva.tokyo");
  });
});

describe("normalizeLinkedIn", () => {
  it.each([
    "https://www.linkedin.com/in/someone",
    "https://linkedin.com/in/someone",
    "https://jp.linkedin.com/in/someone",
  ])("accepts %s", (input) => {
    expect(normalizeLinkedIn(input)).toEqual({ ok: true, value: input });
  });

  it.each([
    "javascript:alert(document.cookie)",
    "http://www.linkedin.com/in/someone",
    "https://evillinkedin.com/in/someone",
    "https://linkedin.com.evil.example/in/someone",
    "https://user:pass@linkedin.com/in/someone",
    "linkedin.com/in/someone",
    "data:text/html,<script>alert(1)</script>",
  ])("rejects %s", (input) => {
    expect(normalizeLinkedIn(input).ok).toBe(false);
  });
});

describe("validateRegistration", () => {
  const valid = {
    name: " Aiko ",
    role: "student",
    organization: "",
    sectors: ["AI", "Climate"],
    instagram: "@aiko",
    linkedin: "",
    startupId: "",
  };

  it("returns a normalized registration", () => {
    expect(validateRegistration(valid)).toEqual({
      ok: true,
      value: {
        name: "Aiko",
        role: "student",
        organization: null,
        sectors: ["AI", "Climate"],
        instagram: "aiko",
        linkedin: null,
        startupId: null,
      },
    });
  });

  it("reports every bad field", () => {
    const result = validateRegistration({
      ...valid,
      name: "",
      role: "admin",
      sectors: ["Crypto"],
      linkedin: "javascript:alert(1)",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.fieldErrors).sort()).toEqual(["linkedin", "name", "role", "sectors"]);
    }
  });

  it("only lets founders name a startup, and only a real one", () => {
    expect(validateRegistration({ ...valid, role: "founder", startupId: "aurora" }).ok).toBe(true);
    expect(validateRegistration({ ...valid, role: "student", startupId: "aurora" }).ok).toBe(false);
    expect(validateRegistration({ ...valid, role: "founder", startupId: "nope" }).ok).toBe(false);
  });

  it("rejects non-object input", () => {
    expect(validateRegistration(null).ok).toBe(false);
  });
});
