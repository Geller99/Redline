import { roster } from "../cars/roster";
import type { Tier } from "../cars/types";
import type { Currency } from "../accounts/api";
import { potFor } from "../live/money";
import type { RacerSetup } from "../live/protocol";
import { judge, liveSetup } from "../live/referee";
import type { Change, RaceRecord } from "../live/room";
import type { Rank } from "../ranks/ranks";
import type { Difficulty } from "../sim/difficulty";
import { FRESH_CONDITION } from "../sim/drivers";
import { COUNTDOWN_SECONDS } from "../sim/inputs";
import { MAX_RACE_S } from "../sim/race";
import { createRng } from "../sim/rng";
import { OPEN_STAKES, openSettings, type OpenStake } from "./queues";

// The house crews: about 200 drivers who step in when no human turns up in 20 s, and race each other
// in cheap batches so the strip never sleeps. No "AI" label anywhere, just a crew tag ("⬢ NIGHTSHIFT").
// Each driver is a seeded AI racer in the sim, so phones, the server and replays all drive it the same way.
// Crew drivers never race in private matches or for real money.

// Eight crews of 25. A crew driver's id is "crew_" + the name in lower case.
const CREW_NAMES = {
  NIGHTSHIFT: [
    "VIPER", "GHOST", "MIDNIGHT", "NOMAD", "RAVEN", "BANDIT", "COBRA", "DIESEL", "ECHO", "FURY", "GRIT", "HALO",
    "JINX", "KARMA", "LYNX", "MAKO", "NOVA", "ONYX", "PHANTOM", "QUASAR", "RIOT", "SABLE", "TORQUE", "UMBRA",
    "VANDAL"
  ],
  DEADLINE: [
    "WRAITH", "XENON", "YETI", "ZERO", "BLITZ", "CHROME", "DRIFT", "EMBER", "FLINT", "GAUGE", "JOLT", "KNOX", "MOJO",
    "NITRO", "PISTON", "QUIRK", "RUST", "SPARK", "TURBO", "VOLT", "WARP", "SHADE", "STATIC", "SIREN", "SLICK"
  ],
  REDEYE: [
    "SMOKE", "SNAKE", "SPECTRE", "STORM", "STRIKER", "SURGE", "TALON", "TANGO", "THORN", "THUNDER", "TITAN", "TOXIC",
    "TRACER", "TRIGGER", "VAPOR", "VENOM", "VERTIGO", "VORTEX", "WOLF", "ZEALOT", "ZODIAC", "ACID", "AXLE", "BOLT",
    "BRAKE"
  ],
  BACKLOT: [
    "CAMBER", "CARBON", "CLUTCH", "CRANK", "DAMPER", "FENDER", "GASKET", "GEARHEAD", "HEADER", "INTAKE", "KICKER",
    "LUGNUT", "MANIFOLD", "NEEDLE", "OCTANE", "PEDAL", "PITBOSS", "RADIAL", "ROTOR", "SHIFTER", "SPOILER", "STROKE",
    "TACH", "THROTTLE", "VALVE"
  ],
  OVERPASS: [
    "WHEELIE", "APEX", "BLAZE", "CINDER", "DUSK", "FLARE", "GLOW", "HAZE", "INFERNO", "LANTERN", "NEON", "NIGHTOWL",
    "ORBIT", "PRISM", "QUAKE", "RUMBLE", "SCORCH", "TEMPEST", "TWILIGHT", "ULTRAVIO", "ALLEY", "ASPHALT", "BRIDGE",
    "CANAL", "DOCKS"
  ],
  GRAVEYARD: [
    "FREEWAY", "GRID", "HARBOR", "JUNCTION", "KERB", "LOWLINE", "METRO", "OVERPASS", "PARKADE", "QUARRY", "RAMP",
    "SKYLINE", "TUNNEL", "UPTOWN", "VIADUCT", "WHARF", "YARD", "BADGER", "BISON", "CONDOR", "COYOTE", "DINGO",
    "FALCON", "FERRET", "GECKO"
  ],
  DRYDOCK: [
    "HORNET", "HYENA", "IBEX", "JACKAL", "KESTREL", "MAMBA", "MANTIS", "MARLIN", "OCELOT", "OSPREY", "PANTHER",
    "PUMA", "SCORPION", "SHRIKE", "SPARROW", "STINGRAY", "TIGER", "WASP", "WEASEL", "ARGO", "BENTO", "CAIRO",
    "DELTA", "ENIGMA", "FIESTA"
  ],
  LOWTIDE: [
    "GAMBIT", "HUSTLE", "INDIGO", "JUNO", "KILO", "LIMA", "MAMBO", "NEXUS", "OMEGA", "PAPA", "QUEBEC", "ROMEO",
    "SIERRA", "UNIFORM", "VICTOR", "WHISKEY", "ZULU", "BOOMBOX", "CASSETTE", "DYNAMO", "FREQ", "GROOVE", "HYPE",
    "KNOCK", "LOOP"
  ],
} as const;

export type CrewTag = keyof typeof CREW_NAMES;

export type CrewDriver = {
  readonly id: string;
  readonly name: string;
  readonly crew: CrewTag;
  readonly base: number; // skill level 0 (street) … 3 (underground), before the drift
  readonly swing: number; // how far the drift moves it, either way
  readonly periodDays: number; // one full drift up and back down
  readonly phase: number; // where in that drift they start (0 … 1)
};

// FNV-1a: a stable number from a string, scaled to 0 … 1. Every crew "personality" comes from its name.
const unit = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
};

export const CREW: readonly CrewDriver[] = (Object.keys(CREW_NAMES) as CrewTag[]).flatMap((crew) =>
  CREW_NAMES[crew].map((name) => ({
    id: `crew_${name.toLowerCase()}`,
    name,
    crew,
    base: 0.3 + unit(`${name}:base`) * 2.4,
    swing: 0.3 + unit(`${name}:swing`) * 0.6,
    periodDays: 9 + Math.floor(unit(`${name}:period`) * 22),
    phase: unit(`${name}:phase`),
  })),
);

export const isCrewId = (id: string): boolean => id.startsWith("crew_");
export const crewById = (id: string): CrewDriver | undefined => CREW.find((d) => d.id === id);

// ── Skill ──

export const AI_LEVELS: readonly Difficulty[] = ["street", "sport", "elite", "underground"];
const DAY_MS = 86_400_000;

// Skill today: the base plus a slow wave, so a driver gets hot for a week or two, then cools off.
export const crewSkill = (d: CrewDriver, now: number): number =>
  d.base + d.swing * Math.sin(2 * Math.PI * (now / DAY_MS / d.periodDays + d.phase));

// The sim's AI level they drive at right now.
export const crewLevel = (d: CrewDriver, now: number): Difficulty =>
  AI_LEVELS[Math.min(3, Math.max(0, Math.round(crewSkill(d, now))))] ?? "sport";

// Their favourite car in a tier: always the same one.
export const crewCar = (d: CrewDriver, tier: Tier): string => {
  const cars = roster.filter((c) => c.tier === tier).map((c) => c.id).sort();
  return cars[Math.floor(unit(`${d.id}:${tier}`) * cars.length)] ?? cars[0] ?? "";
};

// Where each rank's opponent should sit on the skill scale: a rookie meets street and sport drivers,
// a WANTED driver meets elite and underground.
const RANK_TARGET: Readonly<Record<Rank, number>> = { ROOKIE: 0.5, HOTSHOT: 1, KINGPIN: 1.5, OUTLAW: 2, WANTED: 2.5 };
const NEAR = 0.75;

// A crew driver for you from the free ones: near your rank if any are, otherwise anyone. roll: 0 … 1.
export const pickCrew = (pool: readonly CrewDriver[], rank: Rank, now: number, roll: number): CrewDriver | null => {
  const near = pool.filter((d) => Math.abs(crewSkill(d, now) - RANK_TARGET[rank]) <= NEAR);
  const from = near.length > 0 ? near : pool;
  return from[Math.min(from.length - 1, Math.floor(roll * from.length))] ?? null;
};

// How long a crew driver takes to tap READY in the lobby: 2 … 7 s, like a person would.
export const crewReadyDelayMs = (seed: string): number => 2000 + Math.floor(unit(`${seed}:ready`) * 5000);

// ── Crew-vs-crew batches (the cron, every 5 minutes) ──

export const CREW_TOPUP = 100; // a broke crew driver gets this, once a day
export const CREW_BROKE_BELOW = Math.min(...OPEN_STAKES); // can't afford the cheapest open race
const CREW_CURRENCY: Currency = "CR";

// Races per 5-minute batch: 2 when the strip is quiet (mid-morning UTC), up to 8 at the US evening peak.
export const crewRacesFor = (now: number): number => {
  const hour = new Date(now).getUTCHours();
  const busy = (1 + Math.cos((2 * Math.PI * (hour - 2)) / 24)) / 2; // 1 at 02:00 UTC, 0 at 14:00 UTC
  return 2 + Math.round(6 * busy);
};

export type CrewMatch = { readonly a: CrewDriver; readonly b: CrewDriver; readonly tier: Tier; readonly stake: OpenStake };

const TIERS: readonly Tier[] = ["street", "sport", "elite"];

// Pairs for one batch, from drivers who can afford the cheapest stake. Each driver races once per batch.
// 100 CR only when both can afford it (and a coin says so). Seeded: the same seed gives the same pairs.
export const crewMatches = (
  pool: readonly { readonly driver: CrewDriver; readonly credits: number }[], count: number, seed: string,
): CrewMatch[] => {
  const rng = createRng(seed);
  const left = pool.filter((p) => p.credits >= CREW_BROKE_BELOW);
  const take = () => left.splice(Math.floor(rng() * left.length), 1)[0];
  const out: CrewMatch[] = [];
  while (out.length < count && left.length >= 2) {
    const a = take();
    const b = take();
    if (!a || !b) break;
    const rich = a.credits >= 100 && b.credits >= 100;
    out.push({ a: a.driver, b: b.driver, tier: TIERS[Math.floor(rng() * TIERS.length)] ?? "sport", stake: rich && rng() < 0.5 ? 100 : 50 });
  }
  return out;
};

// One crew-vs-crew race, run start to finish right here, as the rows a live race saves:
// the race with both entries, the two stakes, and the pot (or both stakes back if nobody finished).
export const crewRace = (m: CrewMatch, id: string, startAt: number): { readonly record: RaceRecord; readonly changes: Change[] } => {
  const settings = openSettings(m.tier, m.stake);
  const drivers = [m.a, m.b];
  const racers: RacerSetup[] = drivers.map((d) => ({ carId: crewCar(d, m.tier), condition: FRESH_CONDITION, ai: crewLevel(d, startAt) }));
  const outcome = judge(liveSetup(id, settings, racers, [[], []]), MAX_RACE_S + 1); // past the limit: always decided
  if (!outcome) throw new Error("A finished crew race always has an outcome");
  const finish = Math.min(...outcome.timesS.map((t) => t ?? MAX_RACE_S));
  const record: RaceRecord = {
    id, roomCode: "CREW", round: 1, seed: id, settings, currency: CREW_CURRENCY,
    startAt, endedAt: startAt + Math.round((COUNTDOWN_SECONDS + finish) * 1000),
    winner: outcome.winner, forfeit: false, marginM: outcome.marginM,
    entries: drivers.map((d, seat) => ({
      playerId: d.id,
      carId: racers[seat]?.carId ?? "",
      condition: FRESH_CONDITION,
      timeS: outcome.timesS[seat] ?? null,
      won: outcome.winner === seat,
      taps: [],
      ai: racers[seat]?.ai ?? null,
      vsCrew: true,
    })),
  };
  const counts = outcome.winner !== null;
  const changes: Change[] = drivers.flatMap((d, seat): Change[] => {
    const paid = !counts ? m.stake : outcome.winner === seat ? potFor(m.stake) : 0;
    return [
      { playerId: d.id, credits: -m.stake, reason: "stake", ref: id },
      ...(paid > 0 ? [{ playerId: d.id, credits: paid, reason: counts ? "pot" : "refund", ref: id } satisfies Change] : []),
    ];
  });
  return { record, changes };
};
