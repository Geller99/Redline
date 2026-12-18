import { isRaceOver, roster, type CarProfile, type RaceRun } from "@redline/shared";
import { displayRpm } from "../rpm";

// One engine's synth: a shaped tone, a low rumble and pulsed noise, all run through soft distortion.
// Ported from V19. Nodes are built once; each frame only nudges their frequencies and volume.
type EngineVoice = {
  readonly osc: OscillatorNode;
  readonly low: OscillatorNode;
  readonly lowGain: GainNode;
  readonly pulseOsc: OscillatorNode;
  readonly noiseBand: BiquadFilterNode;
  readonly noiseMix: GainNode;
  readonly filter: BiquadFilterNode;
  readonly vol: GainNode;
  carId: string | null; // which car this voice is shaped for
};

export type SoundSystem = {
  readonly ctx: AudioContext;
  readonly voices: readonly EngineVoice[]; // [0] is you, [1] is the rival
  readonly bus: GainNode; // the final mix: engines and cues all end here
  readonly tap: MediaStreamAudioDestinationNode | null; // the same mix as a stream, for the race video
  muted: boolean;
};

// Two seconds of white noise from a fixed seed, so every engine's texture is the same each run.
const noiseBuffer = (ctx: AudioContext): AudioBuffer => {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 21453;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = seed / 2147483648 - 1;
  }
  return buffer;
};

// tanh curve: rounds off peaks like an overdriven speaker, which adds grit.
const softClipCurve = (): Float32Array<ArrayBuffer> => {
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) {
    const x = (2 * i) / (curve.length - 1) - 1;
    curve[i] = Math.tanh(x * 1.8) / Math.tanh(1.8);
  }
  return curve;
};

const createVoice = (
  ctx: AudioContext, out: AudioNode, noise: AudioBuffer, curve: Float32Array<ArrayBuffer>, pan: number, noiseOffsetS: number,
): EngineVoice => {
  const vol = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const osc = ctx.createOscillator();
  const low = ctx.createOscillator();
  const lowGain = ctx.createGain();
  const synth = ctx.createGain();
  const grit = ctx.createWaveShaper();
  const noiseSrc = ctx.createBufferSource();
  const noiseBand = ctx.createBiquadFilter();
  const pulse = ctx.createGain();
  const pulseOsc = ctx.createOscillator();
  const pulseDepth = ctx.createGain();
  const noiseMix = ctx.createGain();
  const panner = ctx.createStereoPanner();

  vol.gain.value = 0;
  synth.gain.value = 0.68;
  grit.curve = curve;
  grit.oversample = "2x";
  filter.type = "lowpass";
  filter.Q.value = 1.6;
  low.type = "triangle";
  noiseSrc.buffer = noise;
  noiseSrc.loop = true;
  noiseBand.type = "bandpass";
  noiseBand.frequency.value = 240;
  noiseBand.Q.value = 0.85;
  pulse.gain.value = 0.55;
  pulseOsc.type = "sine";
  pulseDepth.gain.value = 0.4;
  noiseMix.gain.value = 0.4;
  panner.pan.value = pan;

  // tone + rumble + pulsed noise → grit → lowpass → volume → pan → out
  osc.connect(synth);
  low.connect(lowGain).connect(synth);
  noiseSrc.connect(noiseBand).connect(pulse).connect(noiseMix).connect(synth);
  pulseOsc.connect(pulseDepth).connect(pulse.gain); // the noise throbs with the firing pulses
  synth.connect(grit).connect(filter).connect(vol).connect(panner).connect(out);

  osc.start();
  low.start();
  noiseSrc.start(0, noiseOffsetS);
  pulseOsc.start();
  return { osc, low, lowGain, pulseOsc, noiseBand, noiseMix, filter, vol, carId: null };
};

// A stream of the mix for MediaRecorder. Older browsers lack it: the video is then silent.
const recorderTap = (ctx: AudioContext): MediaStreamAudioDestinationNode | null => {
  try {
    return ctx.createMediaStreamDestination();
  } catch {
    return null;
  }
};

// Browsers start audio suspended until the first tap. Call resumeSound from a tap or key press.
export const createSoundSystem = (): SoundSystem | null => {
  try {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.72;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 4;
    // One bus feeds both the speakers and the recorder tap, so the video hears what you hear.
    const bus = ctx.createGain();
    master.connect(compressor).connect(bus).connect(ctx.destination);
    const tap = recorderTap(ctx);
    if (tap) bus.connect(tap);
    const noise = noiseBuffer(ctx);
    const curve = softClipCurve();
    const voices = [
      createVoice(ctx, master, noise, curve, -0.25, 0),
      createVoice(ctx, master, noise, curve, 0.35, 0.137),
    ];
    return { ctx, voices, bus, tap, muted: false };
  } catch (error) {
    console.warn("Engine audio unavailable", error);
    return null;
  }
};

export const resumeSound = (sound: SoundSystem): void => {
  if (sound.ctx.state === "suspended") sound.ctx.resume().catch(() => {});
};

// Gives a voice this car's character: cylinder count sets the firing harmonics, timbre the tone.
const shapeVoice = (ctx: AudioContext, voice: EngineVoice, car: CarProfile): void => {
  if (voice.carId === car.id) return;
  voice.carId = car.id;
  const cylinders = car.cylinderCount;
  const timbre = car.soundTimbre;
  const firing = cylinders === 2 ? 6 : cylinders;
  const phaseSeed = car.engineName.startsWith("VQ37") ? 22
    : car.engineName.startsWith("VR30") ? 24
    : Math.max(0, roster.findIndex((c) => c.id === car.id));
  const real = new Float32Array(33);
  const imag = new Float32Array(33);
  for (let i = 1; i < 33; i++) {
    const order = i / firing;
    const fire = Math.abs(order - Math.round(order)) < 0.001
      ? 0.72 * Math.pow(0.19 + timbre * 0.18, Math.round(order) - 1)
      : 0;
    const rumble = i === 1 ? 0.58 : i === 2 ? 0.64 : i === 3 ? 0.3 : i === 4 ? 0.16 : 0.022 / Math.sqrt(i);
    imag[i] = fire + rumble * (1.13 - timbre * 0.37);
    real[i] = imag[i]! * 0.28 * Math.sin(i * (1.1 + phaseSeed * 0.13));
  }
  voice.osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
  voice.lowGain.gain.value = 0.42 + (1 - timbre) * 0.35;
  voice.noiseMix.gain.value = 0.48 + (1 - timbre) * 0.24;
};

// Engines off: before the race starts, and whenever a race is thrown away mid-run.
export const silenceEngines = (sound: SoundSystem): void => {
  for (const voice of sound.voices) voice.vol.gain.setTargetAtTime(0, sound.ctx.currentTime, 0.025);
};

// Called every frame: follows each car's RPM. The rival fades as it pulls away or falls behind.
export const updateEngines = (sound: SoundSystem, run: RaceRun, playerIndex: number, clockS: number): void => {
  const now = sound.ctx.currentTime;
  const player = run.racers[playerIndex];
  const rival = run.racers.find((_, i) => i !== playerIndex);
  const active = !sound.muted && !isRaceOver(run);

  sound.voices.forEach((voice, i) => {
    const racer = i === 0 ? player : rival;
    if (!racer || !player) {
      voice.vol.gain.setTargetAtTime(0, now, 0.025);
      return;
    }
    const { car } = racer.racer.driver;
    shapeVoice(sound.ctx, voice, car);

    const rpm = displayRpm(racer, run);
    const rev = rpm / 60;
    const cylinders = car.cylinderCount;
    const wobble = 1 + 0.008 * Math.sin(clockS * 47 + i * 2) + 0.005 * Math.sin(clockS * 71 + i * 4);
    voice.osc.frequency.setTargetAtTime((rev / 2) * wobble, now, 0.025);
    voice.low.frequency.setTargetAtTime(Math.max(24, rev * (cylinders === 2 ? 1 : 0.5)) * wobble, now, 0.04);
    voice.pulseOsc.frequency.setTargetAtTime(rev * (cylinders === 2 ? 3 : cylinders / 2) * wobble, now, 0.025);
    voice.noiseBand.frequency.setTargetAtTime(165 + rpm * 0.025 + car.soundTimbre * 45, now, 0.04);
    voice.filter.frequency.setTargetAtTime(180 + rpm * (0.05 + car.soundTimbre * 0.08), now, 0.035);

    const gapM = Math.abs(player.state.distanceM - racer.state.distanceM);
    const proximity = i === 0 ? 1 : 0.38 / (1 + gapM / 18);
    const running = active && racer.state.finishTimeS === null;
    const level = running ? (racer.state.shiftDelayS > 0 ? 0.06 : 0.34) * proximity : 0;
    voice.vol.gain.setTargetAtTime(level, now, 0.025);
  });
};