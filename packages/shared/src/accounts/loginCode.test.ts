import { describe, expect, it } from "vitest";
import {
  LOGIN_CODE_MAX_TRIES,
  LOGIN_CODE_TTL_MS,
  drawLoginCode,
  loginCodeStatus,
  newLoginCodeState,
  parseLoginCode,
  resendWaitS,
  withWrongTry,
} from "./loginCode";

// A fake random source that hands out the given numbers in order.
const draws = (...values: number[]) => {
  let i = 0;
  return () => values[i++] ?? 0;
};

describe("drawLoginCode", () => {
  it("makes 6 zero-padded digits", () => {
    expect(drawLoginCode(draws(48172))).toBe("048172");
    expect(drawLoginCode(draws(0))).toBe("000000");
    expect(drawLoginCode(draws(1_999_999))).toBe("999999");
  });

  it("throws away unfair and invalid draws and tries again", () => {
    const top = 2 ** 32 - 1; // above the fair limit
    expect(drawLoginCode(draws(top, -1, 1.5, 123456))).toBe("123456");
  });
});

describe("parseLoginCode", () => {
  it("accepts 6 digits, with spaces dropped", () => {
    expect(parseLoginCode("481723")).toBe("481723");
    expect(parseLoginCode(" 481 723 ")).toBe("481723");
    expect(parseLoginCode("000000")).toBe("000000");
  });

  it("rejects wrong lengths, letters and non-strings", () => {
    for (const v of ["48172", "4817231", "48a723", "", "４８１７２３", 481723, null]) expect(parseLoginCode(v)).toBeNull();
  });
});

describe("login code state", () => {
  const now = 1_000_000;

  it("is live until it expires 10 minutes later", () => {
    const state = newLoginCodeState(now);
    expect(loginCodeStatus(state, now)).toBe("live");
    expect(loginCodeStatus(state, now + LOGIN_CODE_TTL_MS - 1)).toBe("live");
    expect(loginCodeStatus(state, now + LOGIN_CODE_TTL_MS)).toBe("expired");
  });

  it("locks after 5 wrong tries, and locked wins over expired", () => {
    let state = newLoginCodeState(now);
    for (let i = 1; i < LOGIN_CODE_MAX_TRIES; i++) state = withWrongTry(state);
    expect(loginCodeStatus(state, now)).toBe("live");
    state = withWrongTry(state);
    expect(loginCodeStatus(state, now)).toBe("locked");
    expect(loginCodeStatus(state, now + LOGIN_CODE_TTL_MS)).toBe("locked");
  });

  it("never changes the old state", () => {
    const state = newLoginCodeState(now);
    withWrongTry(state);
    expect(state.wrongTries).toBe(0);
  });
});

describe("resendWaitS", () => {
  it("counts down 30 seconds after a send, then allows another", () => {
    expect(resendWaitS(0, 0)).toBe(30);
    expect(resendWaitS(0, 2_000)).toBe(28);
    expect(resendWaitS(0, 29_001)).toBe(1);
    expect(resendWaitS(0, 30_000)).toBe(0);
    expect(resendWaitS(0, 90_000)).toBe(0);
  });
});