import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { qs } from '../api.js';
import { useData } from '../hooks.js';
import { TopBar } from '../components/Layout.jsx';
import { Icon } from '../components/icons.jsx';
import { TicketStatus, Loading, ErrorBox } from '../components/ui.jsx';
import { TicketForm, TicketDetail } from '../components/forms.jsx';
import { SERVICE_LABELS, date, money } from '../format.js';

// לוח פאות לפי סטטוס
const COLUMNS = [
  { key: 'RECEIVED', label: 'התקבלה', color: '#CDBBDD' },
  { key: 'IN_PROGRESS', label: 'בטיפול', color: '#7A5A98' },
  { key: 'READY', label: 'מוכנה לאיסוף', color: '#C2507A' },
  { key: 'DAMAGED', label: 'נפגעה', color: '#A1281F' },
];

export default function Wigs() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [maker, setMaker] = useState('');
  const [service, setService] = useState('');
  const [onlyDelayed, setOnlyDelayed] = useState(false);
  const [showDelivered, setShowDelivered] = useState(false);
  const [modal, setModal] = useState(null);

  const { data, error, reload } = useData(`/tickets${qs({ q, wigmakerId: maker, includeDelivered: showDelivered ? '1' : '' })}`);
  const { data: users } = useData('/users');
  const makers = (users ?? []).filter((u) => u.role === 'WIGMAKER');

  // פתיחה מקישור (חיפוש / מסך ראשי)
  useEffect(() => {
    const t = params.get('ticket');
    if (t) { setModal({ ticket: Number(t) }); setParams({}, { replace: true }); }
  }, [params, setParams]);
  const focusStatus = params.get('status');

  const tickets = useMemo(() => (data ?? []).filter((t) =>
    (!service || t.service === service) && (!onlyDelayed || t.delayed)), [data, service, onlyDelayed]);

  return (
    <>
      <TopBar subtitle="לוח לפי סטטוס" title="פאות בטיפול" />
      <div className="row">
        <button className="btn primary" onClick={() => setModal('new')}><Icon name="plus" size={18} stroke={2} />קליטת פאה</button>
        <span className="spacer" />
        <input className="input" style={{ width: 220 }} type="search" placeholder="לקוחה, טלפון או מספר פאה" aria-label="חיפוש" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" style={{ width: 150 }} aria-label="פאנית" value={maker} onChange={(e) => setMaker(e.target.value)}>
          <option value="">כל הפאניות</option>
          {makers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <select className="input" style={{ width: 150 }} aria-label="שירות" value={service} onChange={(e) => setService(e.target.value)}>
          <option value="">כל השירותים</option>
          {Object.entries(SERVICE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="row small" style={{ gap: 6, cursor: 'pointer', minHeight: 44 }}><input type="checkbox" checked={onlyDelayed} onChange={(e) => setOnlyDelayed(e.target.checked)} />מתעכבות בלבד</label>
        <label className="row small" style={{ gap: 6, cursor: 'pointer', minHeight: 44 }}><input type="checkbox" checked={showDelivered} onChange={(e) => setShowDelivered(e.target.checked)} />כולל נמסרו</label>
      </div>
      <ErrorBox error={error} />
      {!data ? <Loading /> : (
        <div className="board">
          {[...COLUMNS, ...(showDelivered ? [{ key: 'DELIVERED', label: 'נמסרה', color: '#2B6A4C' }] : [])].map((col) => {
            const list = tickets.filter((t) => t.status === col.key);
            return (
              <section key={col.key} className="column" aria-label={col.label} style={focusStatus === col.key ? { boxShadow: '0 0 0 2px var(--pink-light)' } : undefined}>
                <h3><span className="dot" style={{ width: 10, height: 10, borderRadius: 3, background: col.color }} />{col.label}<span className="spacer" /><span className="muted small">{list.length}</span></h3>
                {list.map((t) => (
                  <button key={t.id} type="button" className="wig-card" aria-label={`פאה ${t.number}, ${t.customer.name}, ${t.serviceLabel}`} onClick={() => setModal({ ticket: t.id })}>
                    <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                      <span className="num">#{t.number}</span>
                      {t.delayed ? <TicketStatus ticket={t} /> : <span className="small muted">יעד {date(t.dueAt)}</span>}
                    </div>
                    <div style={{ fontSize: 14 }}>{t.customer.name}</div>
                    <div className="small muted">{t.serviceLabel}{t.description ? ` · ${t.description}` : ''}</div>
                    <div className="row small" style={{ justifyContent: 'space-between' }}>
                      <span className={t.wigmaker ? '' : 'muted'}>{t.wigmaker ? t.wigmaker.name + (t.wigmaker.onVacation ? ' (בחופש)' : '') : 'ללא פאנית'}</span>
                      {t.balance > 0 && <span className="muted">יתרה {money(t.balance)}</span>}
                    </div>
                  </button>
                ))}
                {!list.length && <div className="empty small">אין פאות</div>}
              </section>
            );
          })}
        </div>
      )}
      {modal === 'new' && <TicketForm onClose={() => setModal(null)} onDone={reload} />}
      {modal?.ticket && <TicketDetail ticketId={modal.ticket} onClose={() => setModal(null)} onChanged={reload} />}
    </>
  );
}
