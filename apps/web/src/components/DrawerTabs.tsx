import { unseenBeats } from "@redline/shared";
import { usePresence } from "../hooks/usePresence";
import { TABS, useTabs } from "../hooks/useTabs";
import "../styles/tabs.css";

// RACE · FEED · PROFILE · RANKINGS (TabRace and friends). The FEED badge counts only FOR YOU:
// challenges waiting for you, and "Kay beat your best" lines you haven't seen yet (misses never count).
export const DrawerTabs = () => {
  const tab = useTabs((s) => s.tab);
  const setTab = useTabs((s) => s.setTab);
  const seenAt = useTabs((s) => s.feedSeenAt);
  const forYou = usePresence((s) => {
    const challenges = s.forYou.filter((i) => i.kind === "challenge").length;
    const notices = s.forYou.flatMap((i) => (i.kind === "best" ? [i.notice] : []));
    return challenges + unseenBeats(notices, seenAt);
  });

  return (
    <nav className="drawer-tabs" role="tablist">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={tab === t.id}
          className={tab === t.id ? "on" : undefined}
          onClick={() => setTab(t.id)}
        >
          {t.label}
          {t.id === "feed" && forYou > 0 && <i>{forYou}</i>}
        </button>
      ))}
    </nav>
  );
};
