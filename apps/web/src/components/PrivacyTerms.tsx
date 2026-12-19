import { Fragment, useState, type FormEvent, type ReactNode } from "react";
import { CONTACT_EMAIL, TERMS, TERMS_UPDATED } from "../game/privacyText";
import { useAccount } from "../hooks/useAccount";
import { useLiveMode } from "../hooks/useLiveMode";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { usePrivacy } from "../hooks/usePrivacy";
import "../styles/privacy.css";

// "**bold**" and "`code`" inside a line of the terms → elements. (A render helper, not a component.)
const rich = (line: string): ReactNode =>
  line.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) =>
    part.startsWith("**") ? <b key={i}>{part.slice(2, -2)}</b>
    : part.startsWith("`") ? <code key={i}>{part.slice(1, -1)}</code>
    : <Fragment key={i}>{part}</Fragment>);

// PRIVACY & TERMS (Privacy, PrivacyDelete, DeskPrivacy): swaps the drawer (desktop: the left panel), scrolls inside it.
// From PROFILE it ends with DELETE YOUR ACCOUNT; from the sign-in step it has no delete box and ← BACK.
// The delete is the only place in the game an account can be deleted: type your name, then DELETE FOREVER.
export const PrivacyTerms = () => {
  const view = usePrivacy((s) => s.view);
  const close = usePrivacy((s) => s.close);
  const me = useAccount((s) => s.me);
  const busy = useAccount((s) => s.busy);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [failed, setFailed] = useState(false);

  const fromProfile = view === "profile" && me?.name;
  const name = me?.name ?? "";
  const matches = typed.trim().toLowerCase() === name.toLowerCase() && name !== "";

  // DELETE FOREVER: gone, signed out, LIVE off, the local wallet back, then ACCOUNT DELETED.
  const remove = async (e: FormEvent) => {
    e.preventDefault();
    if (!matches) return;
    const ok = await useAccount.getState().deleteAccount(typed.trim());
    if (!ok) return setFailed(true);
    useLiveMode.getState().setLive(false);
    void useLiveRoom.getState().loadWallet();
    usePrivacy.getState().deleted();
  };

  return (
    <>
      <div className="sheet-head tight">
        <button type="button" className="sheet-toggle" onClick={close}>{fromProfile ? "← PROFILE" : "← BACK"}</button>
        <span>PRIVACY &amp; TERMS</span>
      </div>
      <p className="pv-lead">Updated {TERMS_UPDATED}. <b>Creating an account means you agree to these terms.</b></p>
      {TERMS.map((s) => (
        <section key={s.title} className="pv-sec">
          <h3>{s.title}</h3>
          {s.text && <p>{rich(s.text)}</p>}
          {s.items && <ul>{s.items.map((item) => <li key={item}>{rich(item)}</li>)}</ul>}
        </section>
      ))}
      <section className="pv-sec">
        <h3>CONTACT</h3>
        <p>Questions or a data request: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
      </section>

      {fromProfile && (
        <section className="pv-sec pv-del">
          <h3>DELETE YOUR ACCOUNT</h3>
          {!confirming ? (
            <>
              <p>Erases your email, name, credits, garage, rank, follows and best runs at once. Races you drove stay in other drivers' history without your name.</p>
              <button type="button" className="pv-go" onClick={() => setConfirming(true)}>DELETE ACCOUNT</button>
            </>
          ) : (
            <form onSubmit={remove}>
              <p><b>This erases {name} for good.</b> Your credits, garage, rank, followers, best run and its Beat My Run link all go. It can't be undone.</p>
              <label className="pv-lbl">
                TYPE {name} TO CONFIRM
                <input value={typed} autoComplete="off" onChange={(e) => { setTyped(e.currentTarget.value); setFailed(false); }} />
              </label>
              {failed && <p className="acc-error">Couldn't delete the account. Try again.</p>}
              <div className="pv-pair">
                <button type="button" className="pv-no" onClick={() => { setConfirming(false); setTyped(""); }}>CANCEL</button>
                <button type="submit" className="pv-go pv-red" disabled={!matches || busy}>DELETE FOREVER</button>
              </div>
            </form>
          )}
        </section>
      )}
    </>
  );
};
