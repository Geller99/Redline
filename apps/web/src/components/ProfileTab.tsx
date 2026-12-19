import { useProfile } from "../hooks/useProfile";
import { AccountBox } from "./AccountBox";
import { ProfileCard } from "./ProfileCard";
import { RivalsList } from "./RivalsList";
import "../styles/tabs.css";
import "../styles/profile.css";

type ProfileTabProps = {
  readonly withCard: boolean; // phone (TabMe): the card is in the tab · desktop (DeskMe): it's already on top
};

// PROFILE: your time-slip card, TOP RIVALS, then ACCOUNT (email, SIGN OUT, PRIVACY & TERMS).
export const ProfileTab = ({ withCard }: ProfileTabProps) => {
  const me = useProfile((s) => s.me);
  if (!me) return <p className="social-empty">Loading…</p>;

  return (
    <>
      {withCard && <ProfileCard profile={me} />}
      <div className="sheet-head tight">
        <span>TOP RIVALS</span>
      </div>
      <RivalsList rivals={me.rivals} />
      <AccountBox />
    </>
  );
};
