import type { ReactNode } from "react";
import type { Bank } from "../game/bank/bank";
import { WalletBadge } from "./WalletBadge";
import "../styles/header.css";
import "../styles/phoneHeader.css";

type PhoneHeaderProps = {
  readonly bank: Bank;
  readonly children: ReactNode; // DAILY · LIVE · speaker
};

// Phone top bar, one row: the REDLINE logo with your balance under it, then DAILY · LIVE · speaker.
// No ↻: R (offline races, keyboard) and the results sheet's PIT go back to the line.
export const PhoneHeader = ({ bank, children }: PhoneHeaderProps) => (
  <header className="phone-header">
    <div className="header-brand">
      <h1>
        RED<b>LINE</b>
      </h1>
      <WalletBadge bank={bank} />
    </div>
    {children}
  </header>
);
