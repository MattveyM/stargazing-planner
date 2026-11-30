import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

// A star that saves a site to your favorites. If you're not logged in, it takes you to log in first.
export default function FavoriteButton({ site, showLabel = false }) {
  const { user, favoriteIds, toggleFavorite } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const saved = favoriteIds.has(site.id);

  function handleClick(event) {
    event.stopPropagation(); // don't also select the table row
    if (!user) {
      navigate("/login", { state: { from: location.pathname + location.search } });
      return;
    }
    toggleFavorite(site.id);
  }

  const label = saved ? `Remove ${site.name} from favorites` : `Save ${site.name} to favorites`;
  return (
    <button
      type="button"
      className={`favorite-button${saved ? " saved" : ""}`}
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={label}
      title={user ? label : "Log in to save favorites"}
    >
      <span aria-hidden="true">{saved ? "★" : "☆"}</span>
      {showLabel && <span className="favorite-text">{saved ? "Saved" : "Save"}</span>}
    </button>
  );
}
