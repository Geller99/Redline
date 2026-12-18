import type { ReactNode } from "react";
import type { Bank } from "../game/bank/bank";
import { WalletBadge } from "./WalletBadge";
import "../styles/header.css";

type ShellHeaderProps = {
  readonly bank: Bank;
  readonly children: ReactNode; // DAILY · LIVE · speaker
};

// Desktop top bar, the same as the phone's: the logo with your balance under it, then DAILY · LIVE · speaker.
export const ShellHeader = ({ bank, children }: ShellHeaderProps) => (
  <header className="shell-header">
    <div className="header-brand">
      <h1>
        RED<b>LINE</b>
      </h1>
      <WalletBadge bank={bank} />
    </div>
    <div className="header-actions">{children}</div>
  </header>
);
