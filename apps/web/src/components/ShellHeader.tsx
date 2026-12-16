type ShellHeaderProps = {
  readonly muted: boolean;
  readonly onToggleSound: () => void;
};

export const ShellHeader = ({ muted, onToggleSound }: ShellHeaderProps) => (
  <header className="shell-header">
    <h1>
      RED<b>LINE</b>
    </h1>
    <small>SHIFT CLUB</small>
    <button type="button" className="sound-toggle" onClick={onToggleSound}>
      {muted ? "♪ OFF" : "♪ ON"}
    </button>
  </header>
);