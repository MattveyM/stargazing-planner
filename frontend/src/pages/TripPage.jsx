import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchTrip } from "../api";
import FavoriteButton from "../components/FavoriteButton";
import ScoreBreakdown from "../components/ScoreBreakdown";
import { roadSeason } from "../utils/roads";
import "../components/SiteDetail.css";
import "./TripPage.css";

// A shared trip: /trips/<code>. Anyone with the link can open it, no login needed.
export default function TripPage() {
  const { code } = useParams();
  const [trip, setTrip] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchTrip(code)
      .then(setTrip)
      .catch((err) =>
        setError(err.message === "Not found" ? "That trip link doesn't exist (it may have been deleted)." : "Can't reach the server."),
      );
  }, [code]);

  if (error) return <main className="trip-page"><p className="error">{error}</p><Link to="/">Find a stargazing spot →</Link></main>;
  if (!trip) return <main className="trip-page"><p>Loading trip...</p></main>;

  const { site, score } = trip;
  return (
    <main className="trip-page">
      <p className="trip-kicker">{trip.shared_by} shared a stargazing trip</p>
      <h1>{trip.name}</h1>
      {site && (
        <p className="detail-meta">
          {site.region}, {site.state} · Sky darkness: Bortle {site.bortle} (1 = darkest, 9 = city) · {roadSeason(site)}
        </p>
      )}
      {site?.notes && <p className="detail-notes">{site.notes}</p>}
      {!trip.road_open && (
        <p className="road-warning">The road here is usually closed this time of year. Check road status before you go.</p>
      )}

      {score ? (
        <section className="night-detail trip-score">
          <ScoreBreakdown night={score} />
        </section>
      ) : (
        <p className="empty">
          There's no forecast for this night yet. Forecasts only go 7 days ahead, and past nights aren&apos;t shown.
        </p>
      )}

      {site && (
        <div className="trip-actions">
          <Link className="trip-open" to={`/sites/${site.id}${trip.night ? `?night=${trip.night}` : ""}`}>
            See the full 7-night forecast →
          </Link>
          <FavoriteButton site={site} showLabel />
        </div>
      )}
    </main>
  );
}
