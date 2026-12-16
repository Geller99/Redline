// Green at 75%+, amber at 50%+, red below. Same thresholds as V19.
export type HealthBand = "good" | "worn" | "bad";

export const healthBand = (health: number): HealthBand => (health >= 75 ? "good" : health >= 50 ? "worn" : "bad");