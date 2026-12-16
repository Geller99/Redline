// The canvas's real on-screen size, in CSS pixels. Overlays are drawn in this space
// so text keeps the same size on a phone and a 4K monitor, like V19's HTML overlay.
export type Screen = {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
};

// Narrow stages (phones) get smaller type, like V19's mobile layout.
export const isNarrow = (screen: Screen): boolean => screen.width < 520;