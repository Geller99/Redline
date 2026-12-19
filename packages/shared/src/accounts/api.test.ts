import { describe, expect, it } from "vitest";
import {
  EMAIL_MAX,
  parseAuthError,
  parseCodeRequest,
  parseEmail,
  parseMe,
  parseNameCheck,
  parseNameRequest,
  parseVerifyRequest,
} from "./api";

describe("parseEmail", () => {
  it("trims and lowercases a valid address", () => {
    expect(parseEmail("  Havoc@Mail.com ")).toBe("havoc@mail.com");
    expect(parseEmail("a.b+race@shift.co.uk")).toBe("a.b+race@shift.co.uk");
  });

  it("rejects things that aren't addresses", () => {
    for (const v of ["", "havoc", "havoc@", "@mail.com", "havoc@mail", "ha voc@mail.com", "a@b@c.com", 42, null]) {
      expect(parseEmail(v)).toBeNull();
    }
  });

  it("rejects addresses over the length limit", () => {
    const local = "x".repeat(EMAIL_MAX - "@mail.com".length);
    expect(parseEmail(`${local}@mail.com`)).not.toBeNull();
    expect(parseEmail(`x${local}@mail.com`)).toBeNull();
  });
});

describe("request parsers", () => {
  it("accept valid bodies and drop extra fields", () => {
    expect(parseCodeRequest({ email: "Havoc@mail.com", admin: true })).toEqual({ email: "havoc@mail.com" });
    expect(parseVerifyRequest({ email: "havoc@mail.com", code: "481 723" })).toEqual({ email: "havoc@mail.com", code: "481723" });
    expect(parseNameRequest({ name: " Havoc ", balance: 1e9 })).toEqual({ name: "Havoc", bestRun: null });
    expect(parseNameRequest({ name: "Kay", bestRun: "b-1797-x" })).toEqual({ name: "Kay", bestRun: "b-1797-x" });
    expect(parseNameRequest({ name: "Kay", bestRun: "../x" })).toEqual({ name: "Kay", bestRun: null }); // a bad id earns no bonus
  });

  it("reject bad or missing fields", () => {
    expect(parseCodeRequest({})).toBeNull();
    expect(parseCodeRequest("havoc@mail.com")).toBeNull();
    expect(parseVerifyRequest({ email: "havoc@mail.com", code: "4817" })).toBeNull();
    expect(parseVerifyRequest({ email: "nope", code: "481723" })).toBeNull();
    expect(parseNameRequest({ name: "Big Jay" })).toBeNull();
    expect(parseNameRequest([])).toBeNull();
  });
});

describe("parseMe", () => {
  const me = { id: "u1", name: "Havoc", balance: 1000, currency: "CR" };

  it("accepts a signed-in player, with or without a name", () => {
    expect(parseMe(me)).toEqual(me);
    expect(parseMe({ ...me, name: null })).toEqual({ ...me, name: null });
  });

  it("carries the sign-in email when the server sends it; anything else there is refused", () => {
    expect(parseMe({ ...me, email: "havoc@example.com" })).toEqual({ ...me, email: "havoc@example.com" });
    expect(parseMe({ ...me, email: null })).toEqual(me);
    expect(parseMe({ ...me, email: 42 })).toBeNull();
  });

  it("rejects bad fields", () => {
    expect(parseMe({ ...me, id: "" })).toBeNull();
    expect(parseMe({ ...me, name: "x" })).toBeNull();
    expect(parseMe({ ...me, name: undefined })).toBeNull();
    expect(parseMe({ ...me, balance: 10.5 })).toBeNull();
    expect(parseMe({ ...me, balance: "1000" })).toBeNull();
    expect(parseMe({ ...me, currency: "SOL" })).toBeNull();
    expect(parseMe(null)).toBeNull();
  });
});

describe("parseAuthError", () => {
  it("reads known error codes only", () => {
    expect(parseAuthError({ error: "nameTaken" })).toBe("nameTaken");
    expect(parseAuthError({ error: "boom" })).toBeNull();
    expect(parseAuthError("nameTaken")).toBeNull();
  });
});

describe("parseNameCheck", () => {
  it("reads the free flag only", () => {
    expect(parseNameCheck({ free: true })).toEqual({ free: true });
    expect(parseNameCheck({ free: false, extra: 1 })).toEqual({ free: false });
    expect(parseNameCheck({ free: "yes" })).toBeNull();
    expect(parseNameCheck(null)).toBeNull();
  });
});