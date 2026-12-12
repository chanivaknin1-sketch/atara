import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../hooks.js';
import { Logo } from '../components/icons.jsx';

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: { username, password } });
      login(token, user);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="splash">
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Logo size={110} animate />
        <div className="fade-up" dir="ltr" style={{ fontFamily: 'Jost, system-ui, sans-serif', fontWeight: 300, textTransform: 'uppercase', letterSpacing: '0.5em', fontSize: 15, marginTop: 20, animationDelay: '.5s' }}>
          Wig Studio
        </div>
      </div>
      <form className="login-form fade-up" style={{ animationDelay: '.8s' }} onSubmit={submit}>
        <label htmlFor="u" className="sr-only">שם משתמש</label>
        <input id="u" autoComplete="username" placeholder="שם משתמש" value={username} onChange={(e) => setUsername(e.target.value)} dir="ltr" style={{ textAlign: 'right' }} autoFocus />
        <label htmlFor="p" className="sr-only">סיסמה</label>
        <input id="p" type="password" autoComplete="current-password" placeholder="סיסמה" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button disabled={busy}>{busy ? 'נכנסת…' : 'כניסה למערכת'}</button>
        {error && <div className="err" role="alert">{error}</div>}
      </form>
      <p style={{ position: 'absolute', bottom: 28, margin: 0, fontSize: 12, opacity: 0.6 }}>מערכת ניהול לסלון</p>
    </div>
  );
}
