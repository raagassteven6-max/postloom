import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { useAuth } from "@/app/auth/AuthContext";

export function LoginPage() {
  const { session, loading, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  if (!loading && session) return <Navigate to="/" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await signIn(email.trim(), password);
      if (result) setError(result);
    } finally {
      setSubmitting(false);
    }
  }

  return <div className="auth-screen"><form className="auth-card" onSubmit={handleSubmit}>
    <h1>Postloom</h1><p className="sub">Private property-listing content workflow.</p>
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
    <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
    <button className="btn btn-block" type="submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button>
  </form></div>;
}
