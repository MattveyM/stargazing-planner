import { BrowserRouter, Link, Route, Routes, useNavigate } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import AuthProvider from "./auth/AuthProvider";
import ProtectedRoute from "./auth/ProtectedRoute";
import SearchPage from "./components/SearchPage";
import SiteDetail from "./components/SiteDetail";
import AccountPage from "./pages/AccountPage";
import AdminPage from "./pages/AdminPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import TripPage from "./pages/TripPage";

// Top bar: shows "Log in / Sign up", or the user's name and "Log out" when logged in.
function Header() {
  const { user, loading, logOut } = useAuth();
  const navigate = useNavigate();

  async function handleLogOut() {
    await logOut();
    navigate("/");
  }

  return (
    <header className="app-header">
      <Link to="/" className="brand">★ Stargazing Planner</Link>
      {!loading && (
        <nav className="header-nav">
          {user ? (
            <>
              {user.is_admin && <Link to="/admin">Admin</Link>}
              <Link to="/account">{user.display_name || user.email}</Link>
              <button type="button" onClick={handleLogOut}>Log out</button>
            </>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/signup" className="signup-link">Sign up</Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Header />
        <Routes>
          {/* The search page stays on screen; site details open on top of it at /sites/12 */}
          <Route path="/" element={<SearchPage />}>
            <Route path="sites/:siteId" element={<SiteDetail />} />
          </Route>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          {/* Shared trip links: anyone can open these */}
          <Route path="/trips/:code" element={<TripPage />} />
          {/* Protected: only for logged-in users */}
          <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
          {/* Admins only (the server checks too) */}
          <Route path="/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
