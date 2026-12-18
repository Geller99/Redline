import "../styles/account.css";

type SignInHeadProps = {
  readonly title: string; // "SIGN IN TO GO LIVE"
  readonly onBack?: () => void; // leave out: no BACK (the name step)
};

// The top line of each sign-in step: the title, and ← BACK on the right.
export const SignInHead = ({ title, onBack }: SignInHeadProps) => (
  <div className="acc-head">
    <span>{title}</span>
    {onBack && (
      <button type="button" className="acc-back" onClick={onBack}>
        ← BACK
      </button>
    )}
  </div>
);