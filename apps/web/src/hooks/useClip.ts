import { create } from "zustand";

// The race video for SHARE VIDEO: the track canvas, filmed while a live race runs.
// The canvas becomes a video stream (captureStream) and MediaRecorder encodes it in the browser.
// It's ready a moment after the result, so the tap on SHARE VIDEO can share it straight away
// (a share sheet only opens right after a tap, with no waiting in between).

export type ClipStatus = "none" | "recording" | "ready" | "unsupported";

type Clip = {
  readonly status: ClipStatus;
  readonly blob: Blob | null;
  readonly ext: "mp4" | "webm";
  readonly start: (canvas: HTMLCanvasElement) => void;
  readonly finish: () => void; // stop filming and keep the video
  readonly discard: () => void;
};

// The best format this browser can record. Safari: MP4. Chrome, Edge, Firefox: WebM.
const FORMATS = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
const pickFormat = (): string | null =>
  typeof MediaRecorder === "undefined" ? null : (FORMATS.find((f) => MediaRecorder.isTypeSupported(f)) ?? null);

const FPS = 30;
const BITS_PER_S = 4_000_000; // about 5 MB for a quarter mile

// The recorder lives outside the store: it's not something to render.
let recorder: MediaRecorder | null = null;

export const useClip = create<Clip>()((set) => ({
  status: "none",
  blob: null,
  ext: "webm",

  start: (canvas) => {
    const old = recorder;
    recorder = null; // first, so the old one's onstop is ignored
    if (old?.state === "recording") old.stop();

    const format = pickFormat();
    if (!format || typeof canvas.captureStream !== "function") return set({ status: "unsupported", blob: null });

    const stream = canvas.captureStream(FPS);
    const rec = new MediaRecorder(stream, { mimeType: format, videoBitsPerSecond: BITS_PER_S });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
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