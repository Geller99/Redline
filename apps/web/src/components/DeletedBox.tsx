import { usePrivacy } from "../hooks/usePrivacy";
import "../styles/privacy.css";

// After DELETE FOREVER (PrivacyDone): signed out, LIVE already off, the local wallet back in the header.
// BACK TO THE GAME closes this and leaves you at the line, offline.
export const DeletedBox = () => {
  const close = usePrivacy((s) => s.close);
  return (
    <div className="pv-done">
      <b>ACCOUNT DELETED</b>
      <p>You're signed out and your account is gone. Offline racing still works on this device.</p>
      <button type="button" className="race-start" onClick={close}>BACK TO THE GAME</button>
    </div>
  );
};
