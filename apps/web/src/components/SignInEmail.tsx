import { useState, type FormEvent } from "react";
import { signInErrorText } from "../game/signInText";
import { useAccount } from "../hooks/useAccount";
import { useLiveMode } from "../hooks/useLiveMode";
import { usePrivacy } from "../hooks/usePrivacy";
import { SignInHead } from "./SignInHead";
import "../styles/live.css";
import "../styles/account.css";
import "../styles/privacy.css";

// Step 1 (AccEmail): your email, SEND CODE. Discord and Phantom are shown greyed out until they exist.
// Signing up means agreeing to PRIVACY & TERMS: the link opens them in place (← BACK returns here).
export const SignInEmail = () => {
  const savedEmail = useAccount((s) => s.email); // back from the code step: the address you typed is still there
  const busy = useAccount((s) => s.busy);
  const error = useAccount((s) => s.error);
  const sendCode = useAccount((s) => s.sendCode);
  const clearError = useAccount((s) => s.clearError);
  const setLive = useLiveMode((s) => s.setLive);
  const [email, setEmail] = useState(savedEmail);

  // A form, so Enter on the keyboard sends too. preventDefault stops the browser reloading the page.
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void sendCode(email);
  };

  return (
    <form className="acc-step" onSubmit={submit}>
      <SignInHead title="SIGN IN TO GO LIVE" onBack={() => setLive(false)} />
      <label className="acc-field">
        EMAIL
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          autoFocus
          value={email}
          onChange={(e) => {
            setEmail(e.currentTarget.value);
            clearError();
          }}
        />
      </label>
      {error && <p className="acc-error">{signInErrorText(error)}</p>}
      <button type="submit" className="live-cta" disabled={busy || email.trim() === ""}>
        {busy ? "SENDING…" : "SEND CODE"}
      </button>
      <p className="acc-or">OR</p>
      <button type="button" className="acc-soon discord" disabled>
        CONTINUE WITH DISCORD <i>SOON</i>
      </button>
      <button type="button" className="acc-soon phantom" disabled>
        SIGN IN WITH PHANTOM <i>SOON</i>
      </button>
      <p className="acc-note">
        Offline racing doesn't need an account.
        <br />
        By signing up you agree to the{" "}
        <button type="button" className="acc-terms" onClick={() => usePrivacy.getState().open("signin")}>Privacy &amp; Terms</button>.
      </p>
    </form>
  );
};