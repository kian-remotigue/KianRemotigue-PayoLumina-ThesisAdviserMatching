import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';
import { Logo, initials } from './ui.jsx';
import Login from './Login.jsx';
import GroupView from './GroupView.jsx';
import AdviserView from './AdviserView.jsx';
import CoordinatorView from './CoordinatorView.jsx';

const ROLE_LABEL = { coordinator: 'Research coordinator', adviser: 'Adviser', group: 'Student group' };

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [toast, setToast] = useState(null);

  // stay logged in after a refresh (the PHP session is still alive)
  useEffect(() => {
    api.me().then(setUser).catch(() => setUser(null)).finally(() => setChecking(false));
  }, []);

  const notify = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  async function logout() {
    await api.logout().catch(() => {});
    setUser(null);
    setToast(null);
  }

  if (checking) return <p className="loading">Loading…</p>;
  if (!user) return <Login onLogin={setUser} />;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand"><Logo /> PayoLumina</div>
        <div className="who">
          <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
          <span className="who-text">
            <strong>{user.name}</strong>
            <span className="muted">{ROLE_LABEL[user.role]}</span>
          </span>
          <button className="btn ghost small" onClick={logout}>Log out</button>
        </div>
      </header>

      <main className="page">
        {user.role === 'group' && <GroupView notify={notify} />}
        {user.role === 'adviser' && <AdviserView user={user} notify={notify} />}
        {user.role === 'coordinator' && <CoordinatorView notify={notify} />}
      </main>

      <footer className="footer">
        <span>PayoLumina · Thesis Adviser Matching</span>
        <span>IT304 · BSIT-3B · Kian Remotigue</span>
      </footer>

      {toast && (
        <div key={toast.id} className={`toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
          {toast.message}
          <button aria-label="Close message" onClick={() => setToast(null)}>×</button>
        </div>
      )}
    </div>
  );
}