import { useState, type FormEvent } from "react";
import { BEST_SIGNUP_BONUS, DRIVER_NAME_MAX } from "@redline/shared";
import { signInErrorText } from "../game/signInText";
import { useAccount } from "../hooks/useAccount";
import { useNameCheck, type NameCheckState } from "../hooks/useNameCheck";
import { SignInHead } from "./SignInHead";
import "../styles/live.css";
import "../styles/account.css";

type SignInNameProps = {
  readonly onDone: () => void;
};

// The line under the field while typing. Null: nothing to say yet.
const checkLine = (state: NameCheckState, name: string): { text: string; ok: boolean } | null => {
  switch (state) {
    case "free":
      return { text: `✓ ${name.trim()} is free`, ok: true };
    case "taken":
      return { text: `${name.trim()} is taken`, ok: false };
    case "short":
      return { text: "At least 3 characters", ok: false };
    case "long":
      return { text: `At most ${DRIVER_NAME_MAX} characters`, ok: false };
    case "chars":
      return { text: "Letters, numbers and _ only", ok: false };
    default:
      return null; // empty, checking, or the check couldn't reach the server (GO LIVE still asks it)
  }
};

// Step 3 (AccName), new accounts only: pick a driver name, GO LIVE. Asked once, never again.
export const SignInName = ({ onDone }: SignInNameProps) => {
  const busy = useAccount((s) => s.busy);
  const error = useAccount((s) => s.error);
  const pickName = useAccount((s) => s.pickName);
  const clearError = useAccount((s) => s.clearError);
  const bonus = useAccount((s) => s.pendingBonus);
  const [name, setName] = useState(bonus?.name ?? ""); // a guest who raced a best link keeps the name they raced with
  const check = useNameCheck(name);
  const line = checkLine(check, name);
  const blocked = check !== "free" && check !== "unknown"; // unknown: let the server decide on GO LIVE

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await pickName(name)) onDone();
  };

  return (
    <form className="acc-step" onSubmit={(e) => void submit(e)}>
      <SignInHead title="PICK YOUR DRIVER NAME" />
      <label className="acc-field">
        DRIVER NAME
        <input
          className="acc-name"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          autoFocus
          maxLength={DRIVER_NAME_MAX}
          value={name}
          onChange={(e) => {
            setName(e.currentTarget.value);
            clearError();
          }}
        />
      </label>
      {error ? (
        <p className="acc-error">{signInErrorText(error)}</p>
      ) : (
        line && <p className={line.ok ? "acc-check ok" : "acc-check"}>{line.text}</p>
      )}
      <button type="submit" className="live-cta" disabled={busy || blocked}>
        {busy ? "SAVING…" : "GO LIVE"}
      </button>
      <p className="acc-note left">{bonus ? `Only asked once. +${BEST_SIGNUP_BONUS} CR bonus on top of your 1,000.` : "Only asked once. Next time LIVE goes straight in."}</p>
    </form>
  );
};