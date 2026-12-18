import type { Bank } from "../game/bank/bank";
import { credits } from "../game/liveText";
import { useLiveMode } from "../hooks/useLiveMode";
import { useLiveRoom } from "../hooks/useLiveRoom";

type WalletBadgeProps = {
  readonly bank: Bank; // the local (offline) wallet
};

// The balance under the REDLINE logo, in gold: "1,190 CR". LIVE on and signed in: your live credits.
// Offline, or still signing in: the local wallet.
export const WalletBadge = ({ bank }: WalletBadgeProps) => {
  const live = useLiveMode((s) => s.live);
  const liveWallet = useLiveRoom((s) => s.wallet);
  return <b className="wallet-badge">{credits(live && liveWallet !== null ? liveWallet : bank.credits)}</b>;
};
