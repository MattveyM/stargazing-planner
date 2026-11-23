import { useEffect, useMemo, useState } from "react";
import { fetchMe, logIn as apiLogIn, logOut as apiLogOut, signUp as apiSignUp } from "../api";
import { AuthContext } from "./AuthContext";

// Wraps the app and keeps track of who is logged in.
export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = not logged in
  const [loading, setLoading] = useState(true); // true until we've asked the server

  // On page load, ask the server who we are (the browser sends the login cookie automatically).
  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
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
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
