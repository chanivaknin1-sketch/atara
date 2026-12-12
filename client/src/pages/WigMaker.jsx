// מסך פאנית (טאבלט): התורים שלה להיום והפאות שלה עם עדכון סטטוס
import { api } from '../api.js';
import { useAuth, useData, useToast } from '../hooks.js';
import { Loading, ErrorBox } from '../components/ui.jsx';
import { longDate, time, date } from '../format.js';

const STEPS = [['RECEIVED', 'התקבלה'], ['IN_PROGRESS', 'בטיפול'], ['READY', 'מוכנה']];

export default function WigMaker() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const { data: wigs, error, reload, setData } = useData('/tickets');
  const { data: appts } = useData('/appointments');

  const setStatus = async (t, status) => {
    if (status === t.status) return;
    if (status === 'DAMAGED' && !window.confirm(`לסמן את פאה #${t.number} כפגומה? המנהלת תקבל התראה.`)) return;
    setData(wigs.map((w) => (w.id === t.id ? { ...w, status } : w)));
    try {
      await api(`/tickets/${t.id}`, { method: 'PATCH', body: { status } });
      toast(status === 'READY' ? `פאה #${t.number} מוכנה – המזכירות יודיעו ללקוחה` : 'הסטטוס עודכן');
    } catch (e) { toast(e.message); }
    reload();
  };

  const open = (wigs ?? []).filter((w) => ['RECEIVED', 'IN_PROGRESS'].includes(w.status)).length;
  const now = new Date();

  return (
    <div className="tablet">
      <header className="row">
        <div>
          <h1>שלום {user.name}</h1>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 15 }}>{longDate()} · {open} פאות פתוחות</p>
        </div>
        <span className="spacer" />
        <button className="btn" style={{ borderRadius: 999, minHeight: 48 }} onClick={logout}>יציאה</button>
      </header>
      <ErrorBox error={error} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
        <section aria-label="התורים שלי היום" className="card stack" style={{ flex: '1 1 300px', maxWidth: 380, borderRadius: 28 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>התורים שלי היום</h2>
          {!appts ? <Loading /> : appts.filter((a) => a.status !== 'CANCELLED').map((a) => {
            const arrived = a.status === 'ARRIVED';
            const past = new Date(+new Date(a.startsAt) + a.durationMin * 60000) < now && !arrived;
            return (
              <div key={a.id} className="row" style={{ flexWrap: 'nowrap', gap: 12, padding: 12, borderRadius: 16, background: arrived ? 'var(--ok-bg)' : 'var(--soft)', opacity: past ? 0.6 : 1 }}>
                <span style={{ fontWeight: 700, fontSize: 16, width: 52 }}>{time(a.startsAt)}</span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{a.customer.name}</div>
                  <div className="small" style={{ color: arrived ? '#4A4352' : 'var(--muted)' }}>{a.service} · {arrived ? 'הגיעה' : `${a.durationMin} דק׳`}</div>
                </div>
              </div>
            );
          })}
          {appts && !appts.length && <div className="empty">אין תורים היום</div>}
          <p className="small muted" style={{ margin: 'auto 0 0' }}>מחירים ותשלומים מטופלים אצל המזכירות.</p>
        </section>

        <section aria-label="הפאות שלי" style={{ flex: '3 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>הפאות שלי</h2>
          {!wigs ? <Loading /> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
              {wigs.map((w) => (
                <article key={w.id} className="card stack" style={{ borderRadius: 28, padding: 16 }}>
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <span style={{ fontSize: 18, fontWeight: 700 }}>#{w.number}</span>
                    <span className="small" style={{ fontWeight: 600, color: w.delayed ? 'var(--warn)' : w.status === 'DAMAGED' ? 'var(--bad)' : 'var(--muted)' }}>
                      {w.status === 'DAMAGED' ? 'סומנה כפגומה' : w.delayed ? `מתעכבת · ${w.daysOpen} ימים` : `יעד ${date(w.dueAt)}`}
                    </span>
                  </div>
                  <div style={{ fontSize: 15 }}>{w.customer.name} · <a href={`tel:${w.customer.phone}`} className="ltr">{w.customer.phone}</a></div>
                  <div className="small muted">{w.serviceLabel}{w.description ? ` · ${w.description}` : ''}</div>
                  <div className="status-group" role="group" aria-label={`סטטוס פאה ${w.number}`}>
                    {STEPS.map(([k, l]) => (
                      <button key={k} type="button" aria-pressed={w.status === k} className={`${w.status === k ? 'on' : ''} ${k === 'READY' ? 'ready' : ''}`} onClick={() => setStatus(w, k)}>{l}</button>
                    ))}
                  </div>
                  {w.status !== 'DAMAGED' && <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start', color: 'var(--bad)' }} onClick={() => setStatus(w, 'DAMAGED')}>דיווח על פאה שנפגעה</button>}
                </article>
              ))}
            </div>
          )}
          {wigs && !wigs.length && <div className="card empty">אין פאות משויכות אלייך כרגע</div>}
          <p className="small muted" style={{ margin: 0 }}>לחיצה על "מוכנה" מעדכנת את המזכירות להודיע ללקוחה.</p>
        </section>
      </div>
    </div>
  );
}
