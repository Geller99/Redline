import { useAccount } from "../hooks/useAccount";
import { useLiveMode } from "../hooks/useLiveMode";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { usePrivacy } from "../hooks/usePrivacy";
import "../styles/privacy.css";

// ACCOUNT at the bottom of PROFILE (AcctProfile, DeskAcct): your email, SIGN OUT, PRIVACY & TERMS ›.
// DELETE ACCOUNT isn't here on purpose: it lives at the bottom of PRIVACY & TERMS only.
export const AccountBox = () => {
  const email = useAccount((s) => s.me?.email ?? null);
  const open = usePrivacy((s) => s.open);

  // SIGN OUT: no confirm. LIVE switches off and the header shows the local wallet again.
  const out = async () => {
    await useAccount.getState().signOut();
    useLiveMode.getState().setLive(false);
    void useLiveRoom.getState().loadWallet();
  };

  return (
    <>
      <div className="sheet-head tight">
        <span>ACCOUNT</span>
      </div>
      <div className="acct-row">
        <span>
          <b>{email ?? "Signed in"}</b>
          <small>Signed in with email</small>
        </span>
        <button type="button" onClick={() => void out()}>SIGN OUT</button>
      </div>
      <button type="button" className="acct-link" onClick={() => open("profile")}>PRIVACY &amp; TERMS ›</button>
    </>
  );
};
