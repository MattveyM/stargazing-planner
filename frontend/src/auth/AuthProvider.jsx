import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addFavorite,
  fetchFavorites,
  fetchMe,
  logIn as apiLogIn,
  logOut as apiLogOut,
  removeFavorite,
  signUp as apiSignUp,
} from "../api";
import { AuthContext } from "./AuthContext";

// Wraps the app and keeps track of who is logged in, and which sites they've saved as favorites.
export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = not logged in
  const [loading, setLoading] = useState(true); // true until we've asked the server
  const [favoriteIds, setFavoriteIds] = useState(() => new Set());

  // On page load, ask the server who we are (the browser sends the login cookie automatically).
  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // Whenever someone logs in, load their favorites (so every star on the page is right).
  useEffect(() => {
    if (!user) {
      setFavoriteIds(new Set());
      return;
    }
    fetchFavorites()
      .then((sites) => setFavoriteIds(new Set(sites.map((site) => site.id))))
      .catch(() => setFavoriteIds(new Set()));
  }, [user]);

  // Save or un-save a site. The star changes right away; it changes back if the server says no.
  const toggleFavorite = useCallback(
    async (siteId) => {
      const wasFavorite = favoriteIds.has(siteId);
      const flip = (set) => {
        const next = new Set(set);
        if (wasFavorite) next.delete(siteId);
        else next.add(siteId);
        return next;
      };
      setFavoriteIds(flip);
      try {
        await (wasFavorite ? removeFavorite(siteId) : addFavorite(siteId));
      } catch {
        setFavoriteIds((set) => {
          const undo = new Set(set);
          if (wasFavorite) undo.add(siteId);
          else undo.delete(siteId);
          return undo;
        });
      }
    },
    [favoriteIds],
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      favoriteIds,
      toggleFavorite,
      async logIn(details) {
        setUser(await apiLogIn(details));
      },
      async signUp(details) {
        setUser(await apiSignUp(details));
      },
      async logOut() {
        await apiLogOut();
        setUser(null);
      },
    }),
    [user, loading, favoriteIds, toggleFavorite],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
