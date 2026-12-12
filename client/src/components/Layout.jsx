import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Icon, Mark } from './icons.jsx';
import { api, qs } from '../api.js';
import { useAuth, useData } from '../hooks.js';
import { ROLE_LABELS, initial } from '../format.js';

// תפריט לפי הרשאות (SPEC.md)
const NAV = [
  { to: '/', label: 'בקרה', icon: 'home', roles: ['MANAGER', 'SECRETARY'], end: true },
  { to: '/appointments', label: 'תורים', icon: 'calendar', roles: ['MANAGER', 'SECRETARY'] },
  { to: '/wigs', label: 'פאות', icon: 'scissors', roles: ['MANAGER', 'SECRETARY'] },
  { to: '/customers', label: 'לקוחות', icon: 'users', roles: ['MANAGER', 'SECRETARY'] },
  { to: '/inventory', label: 'מלאי', icon: 'box', roles: ['MANAGER', 'SECRETARY'] },
  { to: '/payments', label: 'תשלומים', icon: 'card', roles: ['MANAGER', 'SECRETARY'] },
  { to: '/reports', label: 'דוחות', icon: 'chart', roles: ['MANAGER'] },
  { to: '/team', label: 'צוות', icon: 'shield', roles: ['MANAGER'] },
];

const DOT = { danger: 'var(--pink)', warning: 'var(--warn-dot)', info: 'var(--purple)' };

function Bell() {
  const [open, setOpen] = useState(false);
  const { data: alerts, reload } = useData('/alerts');
  const ref = useRef();
  useEffect(() => {
    const t = setInterval(reload, 60000);
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => { clearInterval(t); document.removeEventListener('mousedown', close); };
  }, [reload]);
  const count = alerts?.length ?? 0;
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="icon-btn" aria-label={`התראות: ${count}`} aria-expanded={open} onClick={() => { setOpen(!open); reload(); }}>
        <Icon name="bell" />
        {count > 0 && <span className="badge">{count}</span>}
      </button>
      {open && (
        <div className="popover" role="dialog" aria-label="התראות">
          <strong>התראות</strong>
          {(alerts ?? []).map((a, i) => (
            <div key={i} className="row small" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <span className="dot" style={{ background: DOT[a.level], marginTop: 6 }} />{a.text}
            </div>
          ))}
          {!count && <div className="small muted">אין התראות פתוחות</div>}
        </div>
      )}
    </div>
  );
}

function GlobalSearch() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const nav = useNavigate();
  const input = useRef();
  useEffect(() => {
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!q.trim()) { setRes(null); return; }
    const t = setTimeout(async () => { try { setRes(await api(`/search${qs({ q })}`)); } catch { setRes(null); } }, 200);
    return () => clearTimeout(t);
  }, [q]);
  const go = (path) => { setQ(''); setRes(null); nav(path); };
  return (
    <div className="search">
      <label htmlFor="gsearch" className="sr-only">חיפוש</label>
      <Icon name="search" size={18} stroke={2} style={{ color: 'var(--muted)' }} />
      <input id="gsearch" ref={input} type="search" placeholder="חיפוש לקוחה או מספר פאה" value={q}
        onChange={(e) => setQ(e.target.value)} onBlur={() => setTimeout(() => setRes(null), 150)} />
      <span dir="ltr" className="small muted" style={{ background: '#fff', borderRadius: 6, padding: '2px 6px', fontSize: 11 }}>Ctrl K</span>
      {res && (
        <div className="popover" style={{ right: 0, left: 'auto' }}>
          {res.customers.map((c) => (
            <button key={c.id} type="button" className="list-row" style={{ border: 0, cursor: 'pointer' }} onClick={() => go(`/customers?id=${c.id}`)}>
              <span>{c.name}</span><span className="muted ltr">{c.phone}</span>
            </button>
          ))}
          {res.tickets.map((t) => (
            <button key={t.id} type="button" className="list-row" style={{ border: 0, cursor: 'pointer' }} onClick={() => go(`/wigs?ticket=${t.id}`)}>
              <span>פאה #{t.number} · {t.customer.name}</span><span className="muted">{t.serviceLabel}</span>
            </button>
          ))}
          {!res.customers.length && !res.tickets.length && <div className="small muted">לא נמצאו תוצאות</div>}
        </div>
      )}
    </div>
  );
}

export function TopBar({ title, subtitle }) {
  const { user } = useAuth();
  return (
    <header className="topbar">
      <div>
        <div className="small muted">{subtitle}</div>
        <h1>{title}</h1>
      </div>
      <div className="tools">
        <GlobalSearch />
        <Bell />
        <div className="avatar" role="img" aria-label={`${user.name} · ${ROLE_LABELS[user.role]}`} title={`${user.name} · ${ROLE_LABELS[user.role]}`}>{initial(user.name)}</div>
      </div>
    </header>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="app">
      <div className="frame">
        <nav className="rail" aria-label="תפריט ראשי">
          <div className="mark" role="img" aria-label="ATARA"><Mark /></div>
          {NAV.filter((n) => n.roles.includes(user.role)).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} aria-label={n.label}>
              <Icon name={n.icon} /><span>{n.label}</span>
            </NavLink>
          ))}
          <button type="button" className="bottom" onClick={logout} aria-label="יציאה"><Icon name="logout" /><span>יציאה</span></button>
        </nav>
        <main className="main"><Outlet /></main>
      </div>
    </div>
  );
}
