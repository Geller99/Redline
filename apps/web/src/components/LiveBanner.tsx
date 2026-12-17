import { useBanner } from "../hooks/useBanner";
import "../styles/liveBanner.css";

// The notice over the track. role="status": screen readers announce it without stealing focus.
export const LiveBanner = () => {
  const banner = useBanner((s) => s.banner);
  if (!banner) return null;
  return (
    <div key={banner.id} className={`live-banner ${banner.tone ?? ""}`} role="status">
      <b>{banner.title}</b>
      <small>{banner.detail}</small>
    </div>
  );
};