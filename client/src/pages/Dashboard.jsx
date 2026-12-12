import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, useData } from '../hooks.js';
import { TopBar } from '../components/Layout.jsx';
import { Icon } from '../components/icons.jsx';
import { LineChart, Avatar, Loading, ErrorBox } from '../components/ui.jsx';
import { TicketForm, AppointmentForm, PaymentForm, TicketDetail } from '../components/forms.jsx';
import { money, moneyK, monthShort, longDate, greeting, time, ROLE_LABELS } from '../format.js';

const STATUS_COLORS = [
  ['RECEIVED', 'התקבלה', '#CDBBDD'], ['IN_PROGRESS', 'בטיפול', '#7A5A98'],
  ['DELAYED', 'מתעכבות', '#D99A2B'], ['READY', 'מוכנות', '#C2507A'],
];

function Donut({ counts }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  let offset = 0;
  return (
    <svg width="112" height="112" viewBox="0 0 42 42" role="img" style={{ flexShrink: 0, transform: 'rotate(-90deg)' }}
      aria-label={STATUS_COLORS.map(([k, l]) => `${l} ${counts[k]}`).join(', ')}>
      <circle cx="21" cy="21" r="15.9" fill="none" stroke="#F1ECF4" strokeWidth="5" />
      {STATUS_COLORS.map(([k, , c]) => {
        const len = (counts[k] / total) * 100;
        const el = <circle key={k} cx="21" cy="21" r="15.9" fill="none" stroke={c} strokeWidth="5" strokeDasharray={`${len} ${100 - len}`} strokeDashoffset={-offset} />;
        offset += len;
        return el;
      })}
    </svg>
  );
}

const DOT = { danger: 'var(--pink)', warning: 'var(--warn-dot)', info: 'var(--purple)' };

export default function Dashboard() {
  const { user } = useAuth();
  const { data: d, error, reload } = useData('/dashboard');
  const [modal, setModal] = useState(null);
  const close = () => setModal(null);

  return (
    <>
      <TopBar subtitle={longDate()} title={`${greeting()}, ${user.name}`} />
      <div className="row">
        <button className="btn primary" onClick={() => setModal('appt')}><Icon name="plus" size={18} stroke={2} />תור חדש</button>
        <button className="btn" onClick={() => setModal('ticket')}><Icon name="scissors" size={18} style={{ color: 'var(--purple)' }} />קליטת פאה</button>
        <button className="btn" onClick={() => setModal('pay')}><Icon name="card" size={18} style={{ color: 'var(--purple)' }} />קבלת תשלום</button>
      </div>
      <ErrorBox error={error} />
      {!d ? <Loading /> : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
          <div style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* שורה עליונה */}
            <section style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
              {d.revenue && (
                <div style={{ flex: '2 1 440px', minWidth: 0, background: 'var(--purple-dark)', color: '#fff', borderRadius: 30, padding: '24px 24px 0', boxShadow: '0 16px 36px rgba(107,76,138,0.30)', display: 'flex', flexDirection: 'column' }}>
                  <div className="row"><h2 style={{ fontSize: 18 }}>הכנסות</h2><span className="spacer" /><span className="small" style={{ opacity: .8 }}>6 חודשים אחרונים</span></div>
                  <div style={{ marginTop: 10 }}>
                    <LineChart points={d.revenue.months.map((m) => ({ label: monthShort(m.month), value: m.amount }))} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'row-reverse', fontSize: 12, textAlign: 'center', paddingTop: 8 }}>
                    {d.revenue.months.map((m, i) => (
                      <span key={m.month} style={{ flex: 1, opacity: i === 5 ? 1 : 0.75 }}>
                        {i === 5 ? <span style={{ display: 'inline-block', padding: '3px 12px', borderRadius: 999, background: '#fff', color: 'var(--purple-dark)', fontWeight: 700 }}>{monthShort(m.month)}</span> : monthShort(m.month)}
                        <div style={{ opacity: .8, marginTop: 2 }}>{moneyK(m.amount)}</div>
                      </span>
                    ))}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', alignItems: 'end', marginTop: 16, textAlign: 'center' }}>
                    <div style={{ paddingBottom: 22 }}><div className="small" style={{ opacity: .8 }}>הכנסות היום</div><div style={{ fontSize: 26, fontWeight: 600, marginTop: 4 }}>{money(d.revenue.today)}</div><div className="small" style={{ opacity: .8 }}>{d.revenue.todayCount} עסקאות</div></div>
                    <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: '24px 24px 0 0', padding: '16px 8px 22px' }}><div className="small" style={{ opacity: .85 }}>הכנסות החודש</div><div style={{ fontSize: 30, fontWeight: 700, marginTop: 4 }}>{money(d.revenue.month)}</div><div className="small" style={{ opacity: .85 }}>{d.revenue.changePct == null ? 'עד היום' : <><span dir="ltr">{d.revenue.changePct > 0 ? '+' : ''}{d.revenue.changePct}%</span> מאותה תקופה בחודש שעבר</>}</div></div>
                    <div style={{ paddingBottom: 22 }}><div className="small" style={{ opacity: .8 }}>חודש קודם</div><div style={{ fontSize: 26, fontWeight: 600, marginTop: 4 }}>{money(d.revenue.prevMonth)}</div><div className="small" style={{ opacity: .8 }}>חודש מלא</div></div>
                  </div>
                </div>
              )}
              <div style={{ flex: '1 1 240px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Link to="/appointments" style={{ flex: 1, background: 'var(--purple)', color: '#fff', borderRadius: 26, padding: 18, display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 12px 28px rgba(122,90,152,0.25)', textDecoration: 'none' }}>
                  <span style={{ width: 52, height: 52, borderRadius: 18, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="calendar" size={24} /></span>
                  <div style={{ flex: 1 }}><div style={{ fontSize: 14, opacity: .85 }}>תורים היום</div><div style={{ fontSize: 26, fontWeight: 700 }}>{d.appointmentsToday.length}</div></div>
                  {(() => { const next = d.appointmentsToday.find((a) => new Date(a.startsAt) > new Date()); return next ? <span className="small" style={{ opacity: .85 }}>הבא {time(next.startsAt)}</span> : null; })()}
                </Link>
                <Link to="/wigs" className="card" style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 14, padding: 18, textDecoration: 'none', color: 'inherit' }}>
                  <span style={{ width: 52, height: 52, borderRadius: 18, background: 'var(--info-bg)', color: 'var(--purple)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="scissors" size={24} /></span>
                  <div style={{ flex: 1 }}><div className="muted" style={{ fontSize: 14 }}>פאות בטיפול</div><div style={{ fontSize: 26, fontWeight: 700 }}>{d.tickets.open}</div></div>
                  {d.tickets.statusCounts.DELAYED > 0 && <span className="pill warn">{d.tickets.statusCounts.DELAYED} מתעכבות</span>}
                </Link>
                {/* הפריט הוורוד היחיד במסך: מה שצריך לטפל בו עכשיו */}
                <div style={{ flex: 1.2, background: 'var(--pink)', color: '#fff', borderRadius: 26, padding: 18, display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 14px 30px rgba(194,80,122,0.30)' }}>
                  <span style={{ width: 52, height: 52, borderRadius: 18, background: 'rgba(255,255,255,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={24} /></span>
                  <div style={{ flex: 1 }}><div style={{ fontSize: 14 }}>מוכנות לאיסוף</div><div style={{ fontSize: 26, fontWeight: 700 }}>{d.tickets.ready.length} פאות</div><div className="small" style={{ opacity: .9 }}>להודיע ללקוחות</div></div>
                  <Link to="/wigs?status=READY" aria-label="לפאות המוכנות" style={{ width: 44, height: 44, borderRadius: '50%', border: '2px solid #fff', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="chevron" size={18} stroke={2.2} /></Link>
                </div>
              </div>
            </section>

            {/* מרכז */}
            <section className="grid">
              <div className="card stack" style={{ gap: 12 }}>
                <div className="card-head" style={{ margin: 0 }}><span className="icon-tile"><Icon name="clock" /></span><h2>פאות לפי סטטוס</h2></div>
                <div className="row" style={{ gap: 16, flexWrap: 'nowrap' }}>
                  <Donut counts={d.tickets.statusCounts} />
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, flex: 1 }}>
                    {STATUS_COLORS.map(([k, l, c]) => (
                      <li key={k} className="row" style={{ justifyContent: 'space-between' }}>
                        <span><span className="dot" style={{ width: 10, height: 10, borderRadius: 3, background: c, marginLeft: 6 }} />{l}</span><strong>{d.tickets.statusCounts[k]}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
                {d.unassigned > 0 && <span className="small muted">{d.unassigned} פאות ללא פאנית</span>}
                <Link to="/wigs" className="small" style={{ marginTop: 'auto' }}>ללוח הפאות ←</Link>
              </div>
              <div className="card stack" style={{ gap: 12 }}>
                <div className="card-head" style={{ margin: 0 }}><span className="icon-tile"><Icon name="card" /></span><h2>לגבות</h2><span style={{ fontSize: 18, fontWeight: 700, color: 'var(--pink-text)' }}>{money(d.balances.total)}</span></div>
                {d.balances.rows.slice(0, 4).map((r) => (
                  <div key={`${r.type}${r.refId}`} className="list-row small"><span>{r.customer.name} <span className="muted">· {r.label}</span></span><strong>{money(r.balance)}</strong></div>
                ))}
                {!d.balances.rows.length && <div className="empty">אין יתרות פתוחות</div>}
                <Link to="/payments" className="small" style={{ marginTop: 'auto' }}>לכל התשלומים ({d.balances.count}) ←</Link>
              </div>
              <div className="card stack" style={{ gap: 12 }}>
                <div className="card-head" style={{ margin: 0 }}><span className="icon-tile"><Icon name="userPlus" /></span><h2>לזמן השבוע</h2><span className="small muted">{d.recallCount} לקוחות</span></div>
                {d.recall.slice(0, 4).map((c) => (
                  <div key={c.id} className="list-row small">
                    <span>{c.name} <span className="muted">· כל {c.recallDays} ימים{c.overdueDays ? ` · באיחור ${c.overdueDays}` : ''}</span></span>
                    <a href={`tel:${c.phone}`}><strong>התקשרות</strong></a>
                  </div>
                ))}
                {!d.recall.length && <div className="empty">אין לקוחות לזימון</div>}
                <Link to="/customers?recall=1" className="small" style={{ marginTop: 'auto' }}>לרשימה המלאה ←</Link>
              </div>
            </section>

            {/* מוכנות לאיסוף */}
            <section className="card">
              <div className="card-head"><h2>פאות מוכנות – להודיע ללקוחה</h2></div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>פאה</th><th>לקוחה</th><th>טלפון</th><th>שירות</th><th>פאנית</th><th>יתרה</th></tr></thead>
                  <tbody>
                    {d.tickets.ready.map((t) => (
                      <tr key={t.id} className="clickable" onClick={() => setModal({ ticket: t.id })}>
                        <td><strong>#{t.number}</strong></td><td>{t.customer.name}</td>
                        <td><a href={`tel:${t.customer.phone}`} className="ltr" onClick={(e) => e.stopPropagation()}>{t.customer.phone}</a></td>
                        <td>{t.serviceLabel}</td><td>{t.wigmaker?.name ?? '—'}</td>
                        <td>{t.balance > 0 ? money(t.balance) : <span className="pill ok">שולם</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!d.tickets.ready.length && <div className="empty">אין פאות מוכנות כרגע</div>}
              </div>
            </section>
          </div>

          {/* צד */}
          <aside aria-label="תורים קרובים והתראות" style={{ flex: '1 1 280px', maxWidth: 360, minWidth: 0, background: '#F6F3FA', borderRadius: 26, padding: '22px 20px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="row"><h2 style={{ fontSize: 17 }}>תורים היום</h2><span className="spacer" /><Link to="/appointments" className="small">הכל</Link></div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
              {d.appointmentsToday.slice(0, 7).map((a) => {
                const now = new Date(); const s = new Date(a.startsAt);
                const current = s <= now && +s + a.durationMin * 60000 > now;
                return (
                  <li key={a.id} className="row" style={{ flexWrap: 'nowrap', gap: 12 }}>
                    <Avatar name={a.customer.name} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{a.customer.name}</div>
                      <div className="small muted">{a.service} · {current ? 'עכשיו' : a.wigmaker?.name ?? 'ללא פאנית'}</div>
                    </div>
                    <span className="small" style={{ fontWeight: current ? 600 : 400, color: current ? 'var(--info)' : 'var(--muted)' }}>{time(a.startsAt)}</span>
                  </li>
                );
              })}
              {!d.appointmentsToday.length && <li className="empty">אין תורים היום</li>}
            </ul>
            <div className="card" style={{ padding: 18 }}>
              <div className="row" style={{ marginBottom: 12 }}><h2 style={{ fontSize: 15 }}>עומס פאניות</h2><span className="spacer" /><span className="small muted">{d.workload.filter((w) => !w.onVacation).length} מתוך {d.workload.length} בסלון</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px 4px' }}>
                {d.workload.map((w) => {
                  const max = Math.max(...d.workload.map((x) => x.openTickets));
                  const high = !w.onVacation && w.openTickets === max && max > 0;
                  return (
                    <div key={w.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, fontSize: 11, color: w.onVacation ? 'var(--muted)' : undefined }}>
                      <span style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600,
                        background: w.onVacation ? '#F1ECF4' : 'var(--info-bg)', color: 'var(--info)',
                        border: w.onVacation ? '1.5px dashed #C9BFD3' : 'none', boxShadow: high ? '0 0 0 2px var(--purple)' : 'none' }}>{w.name[0]}</span>
                      {w.name} · {w.onVacation ? 'בחופש' : w.openTickets}
                    </div>
                  );
                })}
              </div>
              <p className="small muted" style={{ margin: '10px 0 0', fontSize: 11 }}>המספר = פאות פתוחות · מסגרת = העומס הגבוה ביותר</p>
            </div>
            <div className="card stack" style={{ padding: 18 }}>
              <div className="row"><h2 style={{ fontSize: 15 }}>התראות</h2><span className="spacer" />{d.alerts.length > 0 && <span className="badge">{d.alerts.length}</span>}</div>
              {d.alerts.slice(0, 6).map((a, i) => (
                <div key={i} className="row small" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><span className="dot" style={{ background: DOT[a.level], marginTop: 6 }} />{a.text}</div>
              ))}
              {!d.alerts.length && <div className="small muted">אין התראות</div>}
            </div>
            <p className="small muted" style={{ margin: 0 }}>מחוברת כ{ROLE_LABELS[user.role]}</p>
          </aside>
        </div>
      )}
      {modal === 'appt' && <AppointmentForm onClose={close} onDone={reload} />}
      {modal === 'ticket' && <TicketForm onClose={close} onDone={reload} />}
      {modal === 'pay' && <PaymentForm onClose={close} onDone={reload} />}
      {modal?.ticket && <TicketDetail ticketId={modal.ticket} onClose={close} onChanged={reload} />}
    </>
  );
}
