import type { SoundSystem } from "./sound";

// One-shot sounds. The effects layer queues these; the race loop plays them.
export type SoundCue =
  | { readonly kind: "count" }
  | { readonly kind: "go" }
  | { readonly kind: "lock" }
  | { readonly kind: "launch"; readonly perfect: boolean }
  | { readonly kind: "shift"; readonly clean: boolean }
  | { readonly kind: "downshift" }
  | { readonly kind: "nos" }
  | { readonly kind: "overheat" }
  | { readonly kind: "finish" }
  | { readonly kind: "result"; readonly won: boolean };

// A quick pitch sweep: beeps, whooshes and thuds.
const tone = (
  sound: SoundSystem, fromHz: number, toHz: number, durationS = 0.15, volume = 0.08, type: OscillatorType = "triangle",
): void => {
  const { ctx } = sound;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(fromHz, now);
  osc.frequency.exponentialRampToValueAtTime(toHz, now + durationS);
  amp.gain.setValueAtTime(0.001, now);
  amp.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.001, now + durationS);
  osc.connect(amp).connect(sound.bus); // the bus: speakers + video
  osc.start(now);
  osc.stop(now + durationS + 0.01);
};

// A burst of muffled noise that dies fast: the bang from the tailpipe on a shift.
const exhaustPop = (sound: SoundSystem, strength = 0.7): void => {
  const { ctx } = sound;
  const now = ctx.currentTime;
  const length = Math.floor(ctx.sampleRate * 0.13);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp((-i / ctx.sampleRate) * 40);
  }
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  src.buffer = buffer;
  filter.type = "lowpass";
  filter.frequency.value = 490;
  amp.gain.value = 0.25 * strength;
  src.connect(filter).connect(amp).connect(sound.bus);
  src.start(now);
  src.stop(now + 0.13);
};

export const playCue = (sound: SoundSystem, cue: SoundCue): void => {
  if (sound.muted) return;
  switch (cue.kind) {
    case "count":
      return tone(sound, 420, 420, 0.15, 0.1);
    case "go":
      return tone(sound, 900, 1200, 0.16, 0.08);
    case "lock":
      return tone(sound, 380, 620, 0.1, 0.055);
    case "launch":
      return cue.perfect ? tone(sound, 680, 1000, 0.23, 0.085) : tone(sound, 180, 95, 0.23, 0.085);
    case "shift":
      tone(sound, 105, 40, 0.13, 0.08, "triangle");
      return exhaustPop(sound, cue.clean ? 1 : 0.55);
    case "downshift":
      tone(sound, 125, 65, 0.1, 0.06, "triangle");
      return exhaustPop(sound, 0.45);
    case "nos":
      return tone(sound, 180, 900, 0.38, 0.1, "sawtooth");
    case "overheat":
      return tone(sound, 150, 70, 0.25, 0.09);
    case "finish":
      return tone(sound, 680, 1200, 0.22, 0.1);
    case "result":
      return cue.won ? tone(sound, 660, 1300, 0.45, 0.1) : tone(sound, 180, 70, 0.45, 0.1);
  }
};