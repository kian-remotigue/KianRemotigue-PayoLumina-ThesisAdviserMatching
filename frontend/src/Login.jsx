import { useState } from 'react';
import { api } from './api.js';
import { Seats, Logo } from './ui.jsx';

// One demo account per role (passwords are set by api/_setup_passwords.php)
const DEMOS = [
  { role: 'Coordinator', username: 'coordinator', password: 'coord@123' },
  { role: 'Adviser', username: 'adviser1', password: 'adviser@123' },
  { role: 'Student group', username: 'group1', password: 'group@123' },
];

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLogin(await api.login(username, password));
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <main className="login">
      <section className="login-hero">
        <div className="brand"><Logo /> PayoLumina</div>
        <h1>Find a thesis adviser who still has a seat.</h1>
        <p>Every adviser can guide only a few groups. Pick up to three, in order, and the system keeps the count so nobody is overloaded.</p>
        <div className="on-blue"><Seats used={2} max={5} /></div>
      </section>

      <form className="login-form" onSubmit={submit}>
        <h2>Log in</h2>
        <label>Username
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
        </label>
        <label>Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>

        <div className="demo">
          <h3>Demo accounts</h3>
          <ul>
            {DEMOS.map((d) => (
              <li key={d.username}>
                <span><strong>{d.role}:</strong> {d.username} / {d.password}</span>
                <button type="button" className="btn link" onClick={() => { setUsername(d.username); setPassword(d.password); }}>
                  Fill in
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">More: adviser2 to adviser4 (adviser@123), group2 to group5 (group@123).</p>
        </div>
      </form>
    </main>
  );
}