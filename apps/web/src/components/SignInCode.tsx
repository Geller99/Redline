import { useState, type FormEvent } from "react";
import { LOGIN_CODE_DIGITS, resendWaitS, type Me } from "@redline/shared";
import { mmss } from "../game/liveText";
import { signInErrorText } from "../game/signInText";
import { useAccount } from "../hooks/useAccount";
import { useTicker } from "../hooks/useTicker";
import { CodeDigits } from "./CodeDigits";
import { SignInHead } from "./SignInHead";
import "../styles/live.css";
import "../styles/account.css";

type SignInCodeProps = {
  readonly onDone: () => void; // a returning driver (already named) is finished here
};

// Step 2 (AccCode): the 6 digits from the email, VERIFY, the resend countdown and WRONG EMAIL?
export const SignInCode = ({ onDone }: SignInCodeProps) => {
  const email = useAccount((s) => s.email);
  const sentAt = useAccount((s) => s.codeSentAt) ?? 0;
  const busy = useAccount((s) => s.busy);
  const error = useAccount((s) => s.error);
  const verify = useAccount((s) => s.verify);
  const sendCode = useAccount((s) => s.sendCode);
  const editEmail = useAccount((s) => s.editEmail);
  const clearError = useAccount((s) => s.clearError);
  const [code, setCode] = useState("");
  const now = useTicker(true, 500); // the resend countdown
  const waitS = resendWaitS(sentAt, now);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const me: Me | null = await verify(code);
    if (me?.name) onDone(); // new accounts (name null) go on to the name step instead
  };

  // Typing a digit clears the last complaint ("didn't match").
  const typed = (next: string) => {
    setCode(next);
    clearError();
  };

  // A new code: the boxes empty out for it.
  const resend = () => {
    setCode("");
    void sendCode(email);
  };

  return (
    <form className="acc-step" onSubmit={(e) => void submit(e)}>
      <SignInHead title="CHECK YOUR EMAIL" onBack={editEmail} />
      <p className="acc-sent">
        6-digit code sent to <b>{email}</b>
      </p>
      <div className="acc-code">
        {/* key: a resend remounts the boxes, so they start empty with the first one focused */}
        <CodeDigits key={sentAt} length={LOGIN_CODE_DIGITS} label="Login code digit" value="" onChange={typed} />
      </div>
      {error && <p className="acc-error">{signInErrorText(error)}</p>}
      <button type="submit" className="live-cta" disabled={busy || code.length !== LOGIN_CODE_DIGITS}>
        {busy ? "CHECKING…" : "VERIFY"}
      </button>
      <div className="acc-row">
        {waitS > 0 ? (
          <span>Resend in {mmss(waitS * 1000)}</span>
        ) : (
          <button type="button" className="acc-link" disabled={busy} onClick={resend}>
            RESEND CODE
          </button>
        )}
        <button type="button" className="acc-link" onClick={editEmail}>
          WRONG EMAIL?
        </button>
      </div>
    </form>
  );
};