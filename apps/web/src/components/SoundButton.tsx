type SoundButtonProps = {
  readonly muted: boolean;
  readonly onToggle: () => void;
};

// The standard speaker icon: waves while the sound is on, a cross when it's muted.
export const SoundButton = ({ muted, onToggle }: SoundButtonProps) => (
  <button type="button" className="sound-button" aria-label={muted ? "Sound off" : "Sound on"} aria-pressed={!muted} onClick={onToggle}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      {muted ? (
        <path d="m23 9-6 6M17 9l6 6" />
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M19 5a10 10 0 0 1 0 14" />
        </>
      )}
    </svg>
  </button>
);
