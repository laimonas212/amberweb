import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import App from "./App";

const endpoint = "/.netlify/functions/amber-api";

export default function AuthGate() {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${endpoint}?action=me`, { credentials: "same-origin", cache: "no-store" })
      .then((response) => { if (active) setAuthenticated(response.ok); })
      .catch(() => { if (active) setError("Nepavyksta pasiekti serverio. Patikrink Netlify Functions diegimą."); })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);

  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${endpoint}?action=login`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Prisijungti nepavyko.");
      setAuthenticated(true);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Prisijungti nepavyko.");
    } finally { setBusy(false); }
  }

  async function logout() {
    await fetch(`${endpoint}?action=logout`, { method: "POST", credentials: "same-origin" });
    setAuthenticated(false);
  }

  if (checking) return <div className="auth-screen"><div className="auth-card"><div className="auth-mark">a<span>.</span></div><p>Tikrinama sesija…</p></div></div>;
  if (authenticated) return <App onLogout={logout} />;

  return <main className="auth-screen">
    <form className="auth-card" onSubmit={login}>
      <div className="auth-mark">a<span>.</span></div>
      <div className="auth-eyebrow">AMBER WEB · VERSLO VALDYMAS</div>
      <h1>Amber Business</h1>
      <p className="auth-description">Prisijunk prie bendros darbo erdvės.</p>
      <label htmlFor="amber-password">Darbo erdvės slaptažodis</label>
      <div className="auth-input"><LockKeyhole size={17}/><input id="amber-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Įvesk slaptažodį" required /></div>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="auth-submit" type="submit" disabled={busy || !password}>{busy ? "Jungiamasi…" : "Prisijungti"} <ArrowRight size={17}/></button>
      <small>Prieiga suteikiama tik bendros darbo erdvės nariams.</small>
    </form>
  </main>;
}
