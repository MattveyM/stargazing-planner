import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { createTrip, fetchForecast, fetchNights, fetchSite } from "../api";
import { useAuth } from "../auth/AuthContext";
import { isRoadOpen, roadSeason } from "../utils/roads";
import { scoreLevel } from "../utils/skyColors";
import { summarizeNight } from "../utils/summary";
import { formatNight } from "../utils/time";
import CloudChart from "./CloudChart";
import FavoriteButton from "./FavoriteButton";
import ScoreBreakdown from "./ScoreBreakdown";
import "./SiteDetail.css";

const HOUR = 60 * 60 * 1000;

export default function SiteDetail() {
  const { siteId } = useParams(); // from the URL: /sites/12
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [share, setShare] = useState(null); // { link, copied } after making a share link
  const [shareError, setShareError] = useState("");
  const [searchParams] = useSearchParams();
  const pickedNight = searchParams.get("night"); // from the results list: /sites/12?night=2026-11-15
  const [site, setSite] = useState(null);
  const [nights, setNights] = useState([]);
  const [forecast, setForecast] = useState([]);
  const [selectedNight, setSelectedNight] = useState(null);
  const [error, setError] = useState("");

  // Load the site, its 7 nightly scores, and its hourly forecast at the same time.
  useEffect(() => {
    Promise.all([fetchSite(siteId), fetchNights(siteId), fetchForecast(siteId)])
      .then(([siteData, nightData, forecastData]) => {
        setSite(siteData);
        setNights(nightData);
        setForecast(forecastData);
        // Start on the night picked in the search, or else the best night of the week
        const best = nightData.reduce((a, b) => (b.score > a.score ? b : a), nightData[0]);
        const picked = nightData.find((n) => n.night === pickedNight);
        setSelectedNight(picked ? picked.night : best ? best.night : null);
      })
      .catch((err) =>
        setError(err.message === "Not found" ? "That site doesn't exist." : "Can't reach the server."),
      );
  }, [siteId, pickedNight]);

  // Close with the Escape key, like most pop-up windows.
  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && navigate("/");
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  // A new night or site needs a new share link.
  useEffect(() => {
    setShare(null);
    setShareError("");
  }, [siteId, selectedNight]);

  // "Share this night": save it as a trip, then copy the link /trips/<code>.
  async function handleShare() {
    if (!user) {
      navigate("/login", { state: { from: location.pathname + location.search } });
      return;
    }
    // Where the search started (passed along from the results list), or the site itself if opened directly.
    const start = location.state?.search ?? { latitude: site.latitude, longitude: site.longitude, maxDrive: 120 };
    setShareError("");
    try {
      const trip = await createTrip({
        site_id: site.id,
        night: selectedNight,
        start_latitude: start.latitude,
        start_longitude: start.longitude,
        max_drive_minutes: start.maxDrive,
      });
      const link = `${window.location.origin}/trips/${trip.share_code}`;
      let copied = false;
      try {
        await navigator.clipboard.writeText(link);
        copied = true;
      } catch {
        // some browsers block copying; the link is shown so the user can copy it by hand
      }
      setShare({ link, copied });
    } catch (err) {
      setShareError(err.message);
    }
  }

  const night = nights.find((n) => n.night === selectedNight);
  const summary = night ? summarizeNight(night, forecast) : null; // one plain sentence about the night
  const best = nights.length ? Math.max(...nights.map((n) => n.score)) : null;

  // The chart shows the dark hours, plus one hour on each side.
  const nightHours = night?.dark_start
    ? forecast.filter((h) => {
        const t = new Date(h.forecast_hour).getTime();
        return t >= new Date(night.dark_start).getTime() - HOUR && t <= new Date(night.dark_end).getTime() + HOUR;
      })
    : [];

  return (
    <div className="detail-backdrop" onClick={() => navigate("/")}>
      <article className="detail-panel" onClick={(e) => e.stopPropagation()} aria-labelledby="site-title">
        <button className="close-button" onClick={() => navigate("/")} aria-label="Close site details">
          ✕
        </button>

        {error && <p className="error">{error}</p>}
        {!site && !error && <p>Loading…</p>}

        {site && (
          <>
            <header className="detail-header">
              <h2 id="site-title">{site.name}</h2>
              <p className="detail-meta">
                {site.region}, {site.state} · Sky darkness: Bortle {site.bortle} (1 = darkest, 9 = city) ·{" "}
                {roadSeason(site)}
              </p>
              {site.notes && <p className="detail-notes">{site.notes}</p>}
              <div className="detail-actions">
                <FavoriteButton site={site} showLabel />
                {selectedNight && (
                  <button type="button" className="share-button" onClick={handleShare}>
                    {user ? "Share this night" : "Log in to share"}
                  </button>
                )}
              </div>
              {share && (
                <p className="share-result" role="status">
                  {share.copied ? "Link copied! " : "Copy this link: "}
                  <input readOnly value={share.link} onFocus={(e) => e.target.select()} aria-label="Share link" />
                </p>
              )}
              {shareError && <p className="error">{shareError}</p>}
            </header>

            {nights.length === 0 ? (
              <p className="empty">No scores yet. Run the scoring job: python -m jobs.score_nights</p>
            ) : (
              <>
                <h3>Next 7 nights</h3>
                <div className="night-strip" role="list">
                  {nights.map((n) => {
                    const level = scoreLevel(n.score);
                    return (
                      <button
                        key={n.night}
                        role="listitem"
                        className={`night-card ${n.night === selectedNight ? "selected" : ""}`}
                        style={{ background: level.background }}
                        onClick={() => setSelectedNight(n.night)}
                        aria-pressed={n.night === selectedNight}
                      >
                        <span className="night-date">{formatNight(n.night)}</span>
                        <span className="night-score" style={{ color: level.color }}>
                          {n.score}
                        </span>
                        <span className="night-label">
                          {level.label}
                          {n.score === best ? " · Best" : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {night && (
                  <section className="night-detail">
                    {!isRoadOpen(site, night.night) && (
                      <p className="road-warning">
                        The road here is usually closed this time of year. Check road status before you go.
                      </p>
                    )}
                    {summary && <p className="night-summary">{summary}</p>}
                    <ScoreBreakdown night={night} />

                    <h3>Hourly clouds that night</h3>
                    <CloudChart hours={nightHours} />
                  </section>
                )}
              </>
            )}
          </>
        )}
      </article>
    </div>
  );
}
