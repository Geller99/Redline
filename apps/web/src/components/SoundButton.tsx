type SoundButtonProps = {
  readonly muted: boolean;
  readonly onToggle: () => void;
};

export const SoundButton = ({ muted, onToggle }: SoundButtonProps) => (
  <button type="button" className="header-button" onClick={onToggle}>
    {muted ? "♪ OFF" : "♪ ON"}
  </button>
);