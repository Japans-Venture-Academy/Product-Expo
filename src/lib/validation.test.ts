import { describe, expect, it } from "vitest";

import { instagramUrl, normalizeEmail, normalizeInstagram, normalizeLinkedIn, validateRegistration } from "@/lib/validation";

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

describe("normalizeEmail", () => {
  it("trims and lowercases a valid address, any provider", () => {
    expect(normalizeEmail("  Aiko@Gmail.COM ")).toEqual({ ok: true, value: "aiko@gmail.com" });
    expect(normalizeEmail("ken@jva.tokyo")).toEqual({ ok: true, value: "ken@jva.tokyo" });
  });

  it.each(["", "   ", "aiko", "aiko@", "@gmail.com", "aiko@gmail", "a b@gmail.com", `${"a".repeat(250)}@x.io`])(
    "rejects %j",
    (input) => {
      expect(normalizeEmail(input).ok).toBe(false);
    },
  );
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
    email: " Aiko@Gmail.com ",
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
        email: "aiko@gmail.com",
        intro: null,
        lookingFor: [],
        showInMatches: false,
      },
    });
  });

  it("keeps the optional profile extras", () => {
    const result = validateRegistration({
      ...valid,
      intro: "  CS student,\n  building   a study app ",
      lookingFor: ["internship", "explore", "internship"],
      showInMatches: true,
    });
    expect(result.ok && result.value).toMatchObject({
      intro: "CS student, building a study app",
      lookingFor: ["internship", "explore"],
      showInMatches: true,
    });
  });

  it("only opts in to Meet your match on a real true", () => {
    for (const showInMatches of ["true", 1, "yes", null, undefined]) {
      const result = validateRegistration({ ...valid, showInMatches });
      expect(result.ok && result.value.showInMatches).toBe(false);
    }
  });

  it("rejects an unknown goal and an over-long intro", () => {
    const result = validateRegistration({ ...valid, lookingFor: ["world domination"], intro: "x".repeat(101) });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.fieldErrors).sort()).toEqual(["intro", "lookingFor"]);
  });

  it("reports every bad field", () => {
    const result = validateRegistration({
      ...valid,
      name: "",
      role: "admin",
      sectors: ["Crypto"],
      linkedin: "javascript:alert(1)",
      email: "",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.fieldErrors).sort()).toEqual(["email", "linkedin", "name", "role", "sectors"]);
    }
  });

  it("only lets founders name a startup, and only a real one", () => {
    expect(validateRegistration({ ...valid, role: "founder", startupId: "aeruba" }).ok).toBe(true);
    expect(validateRegistration({ ...valid, role: "student", startupId: "aeruba" }).ok).toBe(false);
    expect(validateRegistration({ ...valid, role: "founder", startupId: "nope" }).ok).toBe(false);
  });

  it("rejects non-object input", () => {
    expect(validateRegistration(null).ok).toBe(false);
  });
});
