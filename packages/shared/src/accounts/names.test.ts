import { describe, expect, it } from "vitest";
import { DRIVER_NAME_MAX, DRIVER_NAME_MIN, nameFontPx, nameKey, nameProblem, parseDriverName } from "./names";

describe("nameProblem", () => {
  it("accepts 3 to 8 letters, numbers and underscores", () => {
    for (const name of ["Jay", "Havoc", "x_9", "MIDNIGHT", "a_b_c_d_"]) expect(nameProblem(name)).toBeNull();
  });

  it("flags names that are too short or too long", () => {
    expect(nameProblem("")).toBe("short");
    expect(nameProblem("ab")).toBe("short");
    expect(nameProblem("x".repeat(DRIVER_NAME_MIN))).toBeNull();
    expect(nameProblem("x".repeat(DRIVER_NAME_MAX))).toBeNull();
    expect(nameProblem("x".repeat(DRIVER_NAME_MAX + 1))).toBe("long");
  });

  it("flags spaces, symbols, accents and non-strings", () => {
    for (const name of ["Big Jay", "jay!", "jay-z", "José", "名前名前", "<b>x</b>"]) expect(nameProblem(name)).not.toBeNull();
    expect(nameProblem("Big Jay")).toBe("chars");
    expect(nameProblem(42)).toBe("chars");
    expect(nameProblem(null)).toBe("chars");
  });

  it("trims outer spaces before checking", () => {
    expect(nameProblem("  Havoc  ")).toBeNull();
    expect(nameProblem("  ab  ")).toBe("short");
  });
});

describe("parseDriverName", () => {
  it("returns the trimmed name with its case kept", () => {
    expect(parseDriverName("  HaVoc ")).toBe("HaVoc");
  });

  it("returns null for anything nameProblem refuses", () => {
    for (const v of ["ab", "toolongname", "a b c", 7, undefined, { name: "Havoc" }]) expect(parseDriverName(v)).toBeNull();
  });
});

describe("nameKey", () => {
  it("treats names that differ only by case as the same", () => {
    expect(nameKey("Havoc")).toBe(nameKey("HAVOC"));
    expect(nameKey("Havoc")).toBe("havoc");
    expect(nameKey("Jay_1")).not.toBe(nameKey("Jay_2"));
  });
});

describe("nameFontPx", () => {
  it("keeps 22px up to 5 letters, then drops 2px per extra letter", () => {
    expect(nameFontPx("Jay")).toBe(22);
    expect(nameFontPx("Havoc")).toBe(22);
    expect(nameFontPx("Phantom")).toBe(18);
    expect(nameFontPx("MIDNIGHT")).toBe(16);
  });
});