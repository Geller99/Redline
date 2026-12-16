import { createAiDriver, roster, type CarProfile, type RaceSetup } from "@redline/shared";
import { RaceCanvas } from "./components/RaceCanvas";

const carById = (id: string): CarProfile => {
  const car = roster.find((c) => c.id === id);
  if (!car) throw new Error(`No car ${id}`);
  return car;
};

// Built once, outside the component, so it's the same object on every render.
const demoRace: RaceSetup = {
  seed: "demo",
  finishM: 402.336,
  racers: [
    { kind: "ai", driver: createAiDriver(carById("mustang-gt"), "sport"), difficulty: "sport" },
    { kind: "ai", driver: createAiDriver(carById("chevrolet-camaro-ss"), "sport"), difficulty: "sport" },
  ],
};

export const App = () => (
  <main className="app">
    <RaceCanvas setup={demoRace} playerIndex={0} />
  </main>
);