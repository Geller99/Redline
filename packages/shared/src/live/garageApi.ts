import { roster } from "../cars/roster";
import { bothPrice, quotes, type Part, type Quote, type Service } from "../economy/garage";
import { FRESH_CONDITION, type Condition } from "../sim/drivers";
import { isService } from "./protocol";

// The live garage API's contract: the car check reads your server garage and fixes it before you go live.
// GET /api/garage → GarageReport · POST /api/garage/repair { carId, services } → GarageReport

export const CAR_CHECK_BELOW = 75; // engine or tires under 75%: the car check shows before going live

// One car in your live garage, plus how many live races it's run since its last repair.
export type GarageCar = Condition & { readonly racesSinceFix: number };

// Your live garage and balance. Only cars you've raced live are listed; any other car is fresh.
export type GarageReport = {
  readonly balance: number;
  readonly cars: Readonly<Record<string, GarageCar>>;
};

// One or both parts of one car, fixed in one go (FIX BOTH is a single request, saved all or nothing).
export type RepairRequest = {
  readonly carId: string;
  readonly services: readonly Service[];
};

// A car with no row in the garage: fresh, never raced live.
export const garageCar = (report: GarageReport, carId: string): GarageCar =>
  report.cars[carId] ?? { ...FRESH_CONDITION, racesSinceFix: 0 };

export const needsCarCheck = (condition: Condition): boolean =>
  condition.engineHealth < CAR_CHECK_BELOW || condition.tireHealth < CAR_CHECK_BELOW;

// The job one tap buys for a part: the shop's first job you can afford (rebuild before patch,
// new tires before used). The pit lane tiles and the car check both price a tile with this.
export const jobFor = (credits: number, condition: Condition, part: Part): Quote | null =>
  quotes(credits, condition, part).find((q) => q.cost <= credits) ?? null;

// FIX BOTH: each worn part's job, if the bill is affordable. Null when it isn't (or nothing's worn).
// Two jobs are billed at the FIX BOTH price (20% off); one job at its own price.
export const fixBoth = (credits: number, condition: Condition): readonly Quote[] | null => {
  const jobs = (["engine", "tires"] as const).flatMap((part) => {
    const job = jobFor(credits, condition, part);
    return job ? [job] : [];
  });
  return jobs.length > 0 && fixBothBill(jobs).price <= credits ? jobs : null;
};

// What FIX BOTH costs: the jobs' full price, and what you pay (20% off when it's both parts).
export const fixBothBill = (jobs: readonly Quote[]): { readonly full: number; readonly price: number } => {
  const full = jobs.reduce((sum, job) => sum + job.cost, 0);
  return { full, price: jobs.length === 2 ? bothPrice(full) : full };
};

// ── Checking what crosses the boundary ──

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isHealth = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100;
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;

// Browser → server. A real car, one or two services, never the same part twice.
export const parseRepairRequest = (body: unknown): RepairRequest | null => {
  if (!isRecord(body) || typeof body.carId !== "string") return null;
  const { carId, services } = body;
  if (!roster.some((c) => c.id === carId)) return null;
  if (!Array.isArray(services) || services.length < 1 || services.length > 2 || !services.every(isService)) return null;
  const engineJobs = services.filter((s) => s === "rebuild" || s === "patch").length;
  if (engineJobs > 1 || services.length - engineJobs > 1) return null; // one job per part
  return { carId, services: [...services] };
};

// Server → browser. Rebuilt field by field, so nothing unexpected reaches the game.
export const parseGarageReport = (body: unknown): GarageReport | null => {
  if (!isRecord(body) || typeof body.balance !== "number" || !Number.isFinite(body.balance) || !isRecord(body.cars)) return null;
  const cars: Record<string, GarageCar> = {};
  for (const [carId, car] of Object.entries(body.cars)) {
    if (!isRecord(car) || !isHealth(car.engineHealth) || !isHealth(car.tireHealth) || !isCount(car.racesSinceFix)) return null;
    cars[carId] = { engineHealth: car.engineHealth, tireHealth: car.tireHealth, racesSinceFix: car.racesSinceFix };
  }
  return { balance: body.balance, cars };
};
