import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

// Wrap a page in this to require login. Not logged in -> go to /login, then come back here after.
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="auth-page">Checking your login...</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}
