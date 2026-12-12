import { useMemo, useState } from 'react';
import { api, qs } from '../api.js';
import { useData, useToast } from '../hooks.js';
import { TopBar } from '../components/Layout.jsx';
import { Icon } from '../components/icons.jsx';
import { ApptStatus, Avatar, Loading, ErrorBox } from '../components/ui.jsx';
import { AppointmentForm } from '../components/forms.jsx';
import { longDate, time, startOfDay, addDays, toInputDate } from '../format.js';

export default function Appointments() {
  const toast = useToast();
  const [day, setDay] = useState(startOfDay());
  const [maker, setMaker] = useState('');
  const [modal, setModal] = useState(null);
  const path = `/appointments${qs({ from: day.toISOString(), to: addDays(day, 1).toISOString(), wigmakerId: maker })}`;
  const { data, error, reload } = useData(path);
  const { data: users } = useData('/users');
  const makers = (users ?? []).filter((u) => u.role === 'WIGMAKER');

  const active = useMemo(() => (data ?? []).filter((a) => a.status !== 'CANCELLED'), [data]);

  const setStatus = async (a, status) => {
    try { await api(`/appointments/${a.id}`, { method: 'PATCH', body: { status } }); toast('הסטטוס עודכן'); reload(); }
    catch (e) { toast(e.message); }
  };

  const isToday = +day === +startOfDay();
  return (
    <>
      <TopBar subtitle="יומן" title="תורים" />
      <div className="row">
        <button className="btn primary" onClick={() => setModal('new')}><Icon name="plus" size={18} stroke={2} />תור חדש</button>
        <span className="spacer" />
        <div className="segmented" role="group" aria-label="בחירת יום">
          <button type="button" onClick={() => setDay(addDays(day, -1))} aria-label="יום קודם">→</button>
          <button type="button" className={isToday ? 'on' : ''} onClick={() => setDay(startOfDay())}>היום</button>
          <button type="button" className={+day === +addDays(startOfDay(), 1) ? 'on' : ''} onClick={() => setDay(addDays(startOfDay(), 1))}>מחר</button>
          <button type="button" onClick={() => setDay(addDays(day, 1))} aria-label="יום הבא">←</button>
        </div>
        <label className="sr-only" htmlFor="apd">תאריך</label>
        <input id="apd" type="date" className="input" style={{ width: 170 }} value={toInputDate(day)} onChange={(e) => e.target.value && setDay(startOfDay(new Date(e.target.value)))} />
        <label className="sr-only" htmlFor="apm">פאנית</label>
        <select id="apm" className="input" style={{ width: 170 }} value={maker} onChange={(e) => setMaker(e.target.value)}>
          <option value="">כל הפאניות</option>
          {makers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </div>

      <section className="card">
        <div className="card-head"><span className="icon-tile"><Icon name="calendar" /></span><h2>{longDate(day)}</h2><span className="small muted">{active.length} תורים</span></div>
        <ErrorBox error={error} />
        {!data ? <Loading /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>שעה</th><th>לקוחה</th><th>טיפול</th><th>פאנית</th><th>משך</th><th>סטטוס</th><th><span className="sr-only">פעולות</span></th></tr></thead>
              <tbody>
                {data.map((a) => (
                  <tr key={a.id} className="clickable" onClick={() => setModal(a)} style={{ opacity: a.status === 'CANCELLED' ? 0.5 : 1 }}>
                    <td><strong>{time(a.startsAt)}</strong></td>
                    <td><div className="row" style={{ flexWrap: 'nowrap' }}><Avatar name={a.customer.name} size={34} /><div><div>{a.customer.name}</div><div className="small muted ltr">{a.customer.phone}</div></div></div></td>
                    <td>{a.service}</td>
                    <td>{a.wigmaker?.name ?? <span className="muted">לא שויכה</span>}</td>
                    <td className="muted">{a.durationMin} דק׳</td>
                    <td><ApptStatus status={a.status} /></td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {a.status === 'SCHEDULED' && <button className="btn small" onClick={() => setStatus(a, 'ARRIVED')}>הגיעה</button>}
                      {a.status === 'ARRIVED' && <button className="btn small" onClick={() => setStatus(a, 'DONE')}>הסתיים</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.length && <div className="empty">אין תורים ביום זה</div>}
          </div>
        )}
      </section>

      {modal === 'new' && <AppointmentForm defaultDate={day} onClose={() => setModal(null)} onDone={reload} />}
      {modal && modal !== 'new' && <AppointmentForm appointment={modal} onClose={() => setModal(null)} onDone={reload} />}
    </>
  );
}
