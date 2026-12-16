import type { Bank } from "../game/bank/bank";

type WalletBadgeProps = {
  readonly source: Bank["source"]; // "local" or "live"
  readonly credits: number;
};

// "LOCAL WALLET 1,250 CR" in the phone header. LIVE WALLET once v2 signs you in.
export const WalletBadge = ({ source, credits }: WalletBadgeProps) => (
  <div className="wallet-badge">
    <small>{source === "local" ? "LOCAL" : "LIVE"} WALLET</small>
    <b>{credits.toLocaleString()} CR</b>
  </div>
);