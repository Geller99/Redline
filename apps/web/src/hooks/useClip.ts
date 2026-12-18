import { create } from "zustand";

// The race video for SHARE VIDEO: the track canvas, filmed while a live race runs, with the race's sound.
// The canvas becomes a video stream (captureStream), the sound engine hands over an audio stream,
// and MediaRecorder encodes both into one file in the browser.
// It's ready a moment after the result, so the tap on SHARE VIDEO can share it straight away
// (a share sheet only opens right after a tap, with no waiting in between).

export type ClipStatus = "none" | "recording" | "ready" | "unsupported";

type Clip = {
  readonly status: ClipStatus;
  readonly blob: Blob | null;
  readonly ext: "mp4" | "webm";
  readonly start: (canvas: HTMLCanvasElement, audio: MediaStream | null) => void;
  readonly finish: () => void; // stop filming and keep the video
  readonly discard: () => void;
};

// The best format this browser can record. Safari: MP4 (H.264 + AAC). Chrome, Edge, Firefox: WebM (VP9 + Opus).
// With sound, the format must name an audio codec too, or some browsers refuse the audio track.
const WITH_SOUND = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
const PICTURE_ONLY = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
const pickFormat = (withSound: boolean): string | null =>
  typeof MediaRecorder === "undefined"
    ? null
    : ((withSound ? WITH_SOUND : PICTURE_ONLY).find((f) => MediaRecorder.isTypeSupported(f)) ?? null);

const FPS = 30;
const BITS_PER_S = 4_000_000; // picture: about 5 MB for a quarter mile
const AUDIO_BITS_PER_S = 128_000; // sound: plenty for engine noise

// The recorder lives outside the store: it's not something to render.
let recorder: MediaRecorder | null = null;

export const useClip = create<Clip>()((set) => ({
  status: "none",
  blob: null,
  ext: "webm",

  start: (canvas, audio) => {
    const old = recorder;
    recorder = null; // first, so the old one's onstop is ignored
    if (old?.state === "recording") old.stop();

    // Copies of the audio tracks: stopping a copy at the end leaves the sound engine's own stream alive for the next race.
    const sound = audio?.getAudioTracks().map((t) => t.clone()) ?? [];
    const format = pickFormat(sound.length > 0);
    if (!format || typeof canvas.captureStream !== "function") {
      sound.forEach((t) => t.stop());
      return set({ status: "unsupported", blob: null });
    }

    // Picture from the canvas + sound from the engine, as one stream.
    const stream = new MediaStream([...canvas.captureStream(FPS).getVideoTracks(), ...sound]);
    const rec = new MediaRecorder(stream, {
      mimeType: format,
      videoBitsPerSecond: BITS_PER_S,
      audioBitsPerSecond: AUDIO_BITS_PER_S,
    });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop()); // our copies only
      if (recorder !== rec) return; // discarded or replaced: throw it away
      recorder = null;
      set({ status: "ready", blob: new Blob(chunks, { type: format }), ext: format.startsWith("video/mp4") ? "mp4" : "webm" });
    };
    recorder = rec;
    rec.start(1000); // a chunk every second
    set({ status: "recording", blob: null });
  },

  finish: () => {
    if (recorder?.state === "recording") recorder.stop();
  },

  discard: () => {
    const rec = recorder;
    recorder = null;
    if (rec?.state === "recording") rec.stop();
    set({ status: "none", blob: null });
  },
}));