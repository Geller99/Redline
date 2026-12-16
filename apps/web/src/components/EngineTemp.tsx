import { TEMP_LABELS, tempLevel } from "../game/engineTemp";

type EngineTempProps = {
  readonly heat: number | null; // where the last race left the engine, 0–100; null before your first race
};

// V19's ENGINE TEMP row and bar, under the condition tiles.
export const EngineTemp = ({ heat }: EngineTempProps) => {
  const value = heat ?? 0;
  const level = tempLevel(value);
  return (
    <>
      <div className="temp-row">
        <span>ENGINE TEMP</span>
        <b className={level}>{TEMP_LABELS[level]}</b>
      </div>
      <div className="temp-track">
        <i className={level} style={{ width: `${value}%` }} />
      </div>
    </>
  );
};