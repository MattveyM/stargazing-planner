import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { deleteTrip, fetchFavorites, fetchMyTrips } from "../api";
import { useAuth } from "../auth/AuthContext";
import FavoriteButton from "../components/FavoriteButton";
import { scoreLevel } from "../utils/skyColors";
import "./AuthPages.css";

// Only logged-in users can see this page (it's wrapped in ProtectedRoute in App.jsx).
export default function AccountPage() {
  const { user, logOut, favoriteIds } = useAuth();
  const navigate = useNavigate();
  const [favorites, setFavorites] = useState(null); // null = still loading
  const [trips, setTrips] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetchFavorites(), fetchMyTrips()])
      .then(([favs, myTrips]) => {
        setFavorites(favs);
        setTrips(myTrips);
      })
      .catch(() => setError("Couldn't load your saved spots. Is the back end running?"));
  }, []);

  async function handleLogOut() {
    await logOut();
    navigate("/");
  }

  async function handleDeleteTrip(code) {
    try {
      await deleteTrip(code);
      setTrips((list) => list.filter((t) => t.share_code !== code));
    } catch (err) {
      setError(err.message);
    }
  }

  // Un-starring a site here hides it right away (the star updates the shared favorites list).
  const shownFavorites = favorites?.filter((site) => favoriteIds.has(site.id));

  return (
    <main className="auth-page account-page">
      <section className="auth-card">
        <h1>My account</h1>
        <dl className="account-facts">
          <dt>Name</dt>
          <dd>{user.display_name || "Not set"}</dd>
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </dl>
        <button type="button" className="secondary" onClick={handleLogOut}>
          Log out
        </button>
      </section>

      {error && <p className="error" role="alert">{error}</p>}

      <section className="auth-card">
        <h2>My favorite spots</h2>
        {shownFavorites == null ? (
          <p className="note">Loading...</p>
        ) : shownFavorites.length === 0 ? (
          <p className="note">No favorites yet. Tap the ☆ next to any site in your search results to save it.</p>
        ) : (
          <ul className="saved-list">
            {shownFavorites.map((site) => {
              const level = site.score_tonight != null ? scoreLevel(site.score_tonight) : null;
              return (
                <li key={site.id}>
                  <FavoriteButton site={site} />
                  <Link to={`/sites/${site.id}`}>{site.name}</Link>
                  {level ? (
                    <span className="score-pill" style={{ background: level.background, color: level.color }}>
                      Tonight {site.score_tonight}
                    </span>
                  ) : (
                    <span className="note">No score tonight</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="auth-card">
        <h2>My shared trips</h2>
        {trips == null ? (
          <p className="note">Loading...</p>
        ) : trips.length === 0 ? (
          <p className="note">No shared trips yet. Open a site&apos;s details and press &quot;Share this night&quot;.</p>
        ) : (
          <ul className="saved-list">
            {trips.map((trip) => (
              <li key={trip.share_code}>
                <Link to={`/trips/${trip.share_code}`}>{trip.name}</Link>
                <button type="button" className="link-button" onClick={() => handleDeleteTrip(trip.share_code)}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
