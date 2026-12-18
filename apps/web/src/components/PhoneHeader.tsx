import type { ReactNode } from "react";
import type { Bank } from "../game/bank/bank";
import { useLiveMode } from "../hooks/useLiveMode";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { WalletBadge } from "./WalletBadge";
import "../styles/header.css";
import "../styles/phoneHeader.css";

type PhoneHeaderProps = {
  readonly bank: Bank;
  readonly racing: boolean; // racing: just logo, wallet and ↻
  readonly onReset: () => void;
  readonly children: ReactNode; // the pit row: DAILY, LIVE, ♪
};

// Phone top bar. In the pit: logo + wallet, then a row of buttons. While racing it shrinks to one line.
export const PhoneHeader = ({ bank, racing, onReset, children }: PhoneHeaderProps) => {
  const live = useLiveMode((s) => s.live);
  const liveWallet = useLiveRoom((s) => s.wallet);
  return (
    <header className="phone-header">
      <div className="phone-header-top">
        <h1>
          RED<b>LINE</b>
        </h1>
        {/* LIVE on and signed in: the live wallet. Offline, or still signing in: the local one */}
        {live && liveWallet !== null ? (
          <WalletBadge source="live" credits={liveWallet} />
        ) : (
          <WalletBadge source={bank.source} credits={bank.credits} />
        )}
        {racing && (
          <button type="button" className="header-button reset" aria-label="Back to the line" onClick={onReset}>
            ↻
          </button>
        )}
      </div>
      {!racing && (
        <div className="phone-header-row">
          {children}
          <button type="button" className="header-button reset" aria-label="Back to the line" onClick={onReset}>
            ↻
          </button>
        </div>
      )}
    </header>
  );
};