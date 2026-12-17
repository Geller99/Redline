// How a payout reads before you enter. It's an estimate from your form, so it's rounded to the
// nearest 5; once you enter, the series locks the exact amount and the screen shows that instead.
const ROUND_TO = 5;

// 297 -> 295. The number on its own, for places that put the "~" somewhere else (the series box label).
export const roundedPayout = (offer: number): number => Math.round(offer / ROUND_TO) * ROUND_TO;

// 297 -> "~295". For text that reads in one line, like the track cue and the phone stakes line.
export const approxPayout = (offer: number): string => `~${roundedPayout(offer)}`;