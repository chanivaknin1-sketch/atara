import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons.jsx';
import { api, qs } from '../api.js';
import { TICKET_STATUS, APPT_STATUS, initial } from '../format.js';

export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="סגירה"><Icon name="close" size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Field = ({ label, children, wide }) => (
  <label className={`field ${wide ? 'wide' : ''}`}><span>{label}</span>{children}</label>
);

export const ErrorBox = ({ error }) => (error ? <div className="error-box" role="alert">{error}</div> : null);

export const Loading = () => <div className="empty">טוען…</div>;

export function TicketStatus({ ticket }) {
  if (ticket.delayed) return <span className="pill warn">מתעכבת · {ticket.daysOpen} ימים</span>;
  const s = TICKET_STATUS[ticket.status];
  return <span className={`pill ${s.tone}`}>{s.label}</span>;
}

export function ApptStatus({ status }) {
  const s = APPT_STATUS[status];
  return <span className={`pill ${s.tone}`}>{s.label}</span>;
}

export const Avatar = ({ name, tone = 'info', size = 40 }) => (
  <span aria-hidden="true" style={{
    width: size, height: size, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center',
    justifyContent: 'center', fontWeight: 600,
    background: tone === 'pink' ? 'var(--pink-soft)' : 'var(--info-bg)',
    color: tone === 'pink' ? 'var(--pink-text)' : 'var(--info)',
  }}>{initial(name)}</span>
);

export const PageHead = ({ title, subtitle, children }) => (
  <div className="row" style={{ alignItems: 'flex-end' }}>
    <div>
      {subtitle && <div className="small muted">{subtitle}</div>}
      <h2 style={{ fontSize: 22 }}>{title}</h2>
    </div>
    <span className="spacer" />
    {children}
  </div>
);

// בחירת לקוחה עם חיפוש, ואפשרות להוסיף לקוחה חדשה במקום
export function CustomerPicker({ value, onChange, autoFocus }) {
  const [q, setQ] = useState(value?.name ?? '');
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState(null);
  const timer = useRef();

  useEffect(() => {
    if (!open) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { setList((await api(`/customers${qs({ q })}`)).slice(0, 8)); } catch { setList([]); }
    }, 200);
    return () => clearTimeout(timer.current);
  }, [q, open]);

  const choose = (c) => { onChange(c); setQ(c.name); setOpen(false); setAdding(false); };

  const create = async () => {
    setErr(null);
    try { choose(await api('/customers', { method: 'POST', body: { name: q, phone } })); }
    catch (e) { setErr(e.message); }
  };

  return (
    <div style={{ position: 'relative' }}>
      <input className="input" value={q} autoFocus={autoFocus} placeholder="שם או טלפון"
        onChange={(e) => { setQ(e.target.value); setOpen(true); onChange(null); }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {value && <div className="small muted" style={{ marginTop: 4 }}>✓ {value.name} · <span className="ltr">{value.phone}</span></div>}
      {open && !value && q.trim() && (
        <div className="popover" style={{ right: 0, left: 'auto', width: '100%', top: 50 }}>
          {list.map((c) => (
            <button key={c.id} type="button" className="list-row" style={{ border: 0, cursor: 'pointer', textAlign: 'right' }}
              onMouseDown={(e) => e.preventDefault()} onClick={() => choose(c)}>
              <span>{c.name}</span><span className="muted ltr">{c.phone}</span>
            </button>
          ))}
          {!list.length && <div className="small muted">לא נמצאה לקוחה בשם הזה</div>}
          {!adding ? (
            <button type="button" className="btn small ghost" onMouseDown={(e) => e.preventDefault()} onClick={() => setAdding(true)}>
              <Icon name="plus" size={16} /> לקוחה חדשה: {q}
            </button>
          ) : (
            <div className="row" onMouseDown={(e) => e.preventDefault()}>
              <input className="input" style={{ flex: 1 }} placeholder="טלפון" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <button type="button" className="btn small primary" onClick={create}>הוספה</button>
            </div>
          )}
          {err && <div className="small" style={{ color: 'var(--bad)' }}>{err}</div>}
        </div>
      )}
    </div>
  );
}

// גרף קו פשוט (SVG) – הכנסות חודשיות
export function LineChart({ points, height = 170, color = '#F3A9C4', light = true }) {
  if (!points?.length) return null;
  const w = 600; const pad = 20;
  const max = Math.max(...points.map((p) => p.value), 1);
  const step = (w - pad * 2) / Math.max(1, points.length - 1);
  // RTL: החודש האחרון בצד שמאל
  const xy = points.map((p, i) => [w - pad - i * step, height - 16 - (p.value / max) * (height - 50)]);
  const d = xy.map(([x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = xy[i - 1];
    const cx = (px + x) / 2;
    return `C${cx},${py} ${cx},${y} ${x},${y}`;
  }).join(' ');
  const [lx, ly] = xy[xy.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" style={{ display: 'block', height: 'auto', overflow: 'visible' }} role="img"
      aria-label={points.map((p) => `${p.label}: ${Math.round(p.value)}`).join(', ')}>
      <rect x={lx - 30} y="0" width="60" height={height} rx="18" fill={light ? 'rgba(255,255,255,0.14)' : '#F4F0F8'} />
      <path d={d} stroke={color} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="9" fill={color} stroke="#fff" strokeWidth="3" />
    </svg>
  );
}

// גרף עמודות אופקי
export function Bars({ rows, format }) {
  const max = Math.max(...rows.map((r) => r.amount), 1);
  return (
    <div className="stack">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="row small" style={{ justifyContent: 'space-between' }}><span>{r.label}</span><strong>{format(r.amount)}</strong></div>
          <div style={{ height: 10, borderRadius: 999, background: '#F1ECF4', marginTop: 4 }}>
            <div style={{ height: '100%', width: `${(r.amount / max) * 100}%`, borderRadius: 999, background: 'var(--purple)' }} />
          </div>
        </div>
      ))}
      {!rows.length && <div className="empty">אין נתונים לתקופה</div>}
    </div>
  );
}
