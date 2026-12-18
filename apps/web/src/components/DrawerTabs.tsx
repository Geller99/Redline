import { usePresence } from "../hooks/usePresence";
import { TABS, useTabs } from "../hooks/useTabs";
import "../styles/tabs.css";

// RACE · FEED · PROFILE · RANKINGS (TabRace and friends). The FEED badge counts only FOR YOU:
// challenges waiting for you (and, from P6, "Kay beat your best").
export const DrawerTabs = () => {
  const tab = useTabs((s) => s.tab);
  const setTab = useTabs((s) => s.setTab);
  const forYou = usePresence((s) => s.forYou.length);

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
