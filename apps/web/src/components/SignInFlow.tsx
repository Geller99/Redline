import { selectSignInStep, useAccount } from "../hooks/useAccount";
import { useLiveMode } from "../hooks/useLiveMode";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { SignInCode } from "./SignInCode";
import { SignInEmail } from "./SignInEmail";
import { SignInName } from "./SignInName";

// Signing in to go live: shows whichever step you're on. The phone drawer and the desktop live box
// both use this, so the steps are written once.
export const SignInFlow = () => {
  const step = useAccount(selectSignInStep);

  // Signed in with a name: load the live wallet, and finish a /j/CODE link that was waiting on sign-in.
  const done = () => {
    void useLiveRoom.getState().loadWallet();
    const { pendingJoin, setPendingJoin, setPendingBonus } = useAccount.getState();
    setPendingBonus(null); // the name step claimed it (or the account already existed: no bonus then)
    if (pendingJoin) {
      setPendingJoin(null);
      useLiveMode.getState().openDialog("join", pendingJoin);
    }
  };

  if (step === "email") return <SignInEmail />;
  if (step === "code") return <SignInCode onDone={done} />;
  if (step === "name") return <SignInName onDone={done} />;
  return null;
};