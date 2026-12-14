import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import "./AuthPages.css";

const MIN_PASSWORD = 8;

export default function SignupPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (password.length < MIN_PASSWORD) {
      setError(`Passwords need at least ${MIN_PASSWORD} characters.`);
      return;
    }
    setBusy(true);
    try {
      await signUp({ email, password, displayName });
      navigate(location.state?.from || "/account", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>Create an account</h1>
        <p className="note">Save favorite spots and share trip plans (coming next).</p>

        <label htmlFor="name">Name (optional)</label>
        <input id="name" type="text" autoComplete="name" maxLength={100} value={displayName}
          onChange={(e) => setDisplayName(e.target.value)} />

        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" required value={email}
          onChange={(e) => setEmail(e.target.value)} />

        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="new-password" required value={password}
          aria-describedby="password-hint" onChange={(e) => setPassword(e.target.value)} />
        <p id="password-hint" className="hint">At least {MIN_PASSWORD} characters. Common passwords like &quot;password1&quot; aren&apos;t allowed; a short phrase works well.</p>

        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Creating account..." : "Create account"}
        </button>
        <p className="auth-switch">
          Already have an account? <Link to="/login" state={location.state}>Log in</Link>
        </p>
      </form>
    </main>
  );
}
