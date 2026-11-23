import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import "./AuthPages.css";

// Only logged-in users can see this page (it's wrapped in ProtectedRoute in App.jsx).
export default function AccountPage() {
  const { user, logOut } = useAuth();
  const navigate = useNavigate();

  async function handleLogOut() {
    await logOut();
    navigate("/");
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <h1>My account</h1>
        <dl className="account-facts">
          <dt>Name</dt>
          <dd>{user.display_name || "Not set"}</dd>
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </dl>
        <p className="note">Your favorite spots and saved trips will show up here.</p>
        <button type="button" className="secondary" onClick={handleLogOut}>
          Log out
        </button>
      </section>
    </main>
  );
}
