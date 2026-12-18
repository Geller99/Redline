// Driver names: the one public handle every player gets. The server is the final judge (P2);
// the same rules run in the browser so the name screen can say what's wrong before sending.

export const DRIVER_NAME_MIN = 3;
export const DRIVER_NAME_MAX = 8;

// Letters, numbers and underscore only. No spaces, so a name never needs trimming inside.
const NAME_CHARS = /^[A-Za-z0-9_]+$/;

// Why a name was refused. The sign-in screen turns each one into a short message.
export type NameProblem = "short" | "long" | "chars";

// Null means the name is fine. Checked in order: wrong type or bad characters first, then length.
export const nameProblem = (v: unknown): NameProblem | null => {
  if (typeof v !== "string") return "chars";
  const name = v.trim();
  if (name.length < DRIVER_NAME_MIN) return "short";
  if (name.length > DRIVER_NAME_MAX) return "long";
  return NAME_CHARS.test(name) ? null : "chars";
};

// Unknown input → a valid driver name (outer spaces trimmed, case kept for display), or null.
export const parseDriverName = (v: unknown): string | null =>
  typeof v === "string" && nameProblem(v) === null ? v.trim() : null;

// Uniqueness ignores case: "Havoc" and "HAVOC" are the same driver. The database stores this key
// in a UNIQUE column, so two players can never both claim it, even at the same instant.
export const nameKey = (name: string): string => name.toLowerCase();

// Names shrink as they get longer so they fit the card: 22px up to 5 letters, 2px less for each extra.
const FONT_BASE_PX = 22;
const FONT_FULL_SIZE_LETTERS = 5;
const FONT_STEP_PX = 2;

export const nameFontPx = (name: string): number =>
  FONT_BASE_PX - FONT_STEP_PX * Math.max(0, name.length - FONT_FULL_SIZE_LETTERS);