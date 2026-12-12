import { useState } from 'react';
import { api } from '../api.js';
import { useAuth, useData, useSubmit, useToast } from '../hooks.js';
import { TopBar } from '../components/Layout.jsx';
import { Icon } from '../components/icons.jsx';
import { Modal, Field, ErrorBox, Loading, Avatar } from '../components/ui.jsx';
import { ROLE_LABELS, date } from '../format.js';

const PERMISSIONS = [
  ['צפייה בכל הסלון', 'כן', 'כן', 'רק התורים והפאות שלה'],
  ['קביעת תורים', 'כן', 'כן', 'לא'],
  ['קליטת פאה ושיוך לפאנית', 'כן', 'כן', 'לא'],
  ['עדכון סטטוס פאה', 'כן', 'כן', 'לפאות שלה'],
  ['גביית תשלום ומחירים', 'כן', 'כן', 'לא'],
  ['דוחות והכנסות', 'כן', 'לא', 'לא'],
  ['ניהול מלאי וספקים', 'כן', 'צפייה', 'לא'],
  ['ניהול משתמשים', 'כן', 'לא', 'לא'],
  ['שם וטלפון של לקוחה', 'כן', 'כן', 'ללקוחות שלה'],
];

function UserForm({ u, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ username: u?.username ?? '', name: u?.name ?? '', phone: u?.phone ?? '', role: u?.role ?? 'WIGMAKER', password: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const { run, busy, error } = useSubmit(async () => {
    if (u) {
      const body = { name: f.name, phone: f.phone, role: f.role };
      if (f.password) body.password = f.password;
      await api(`/users/${u.id}`, { method: 'PATCH', body });
    } else await api('/users', { method: 'POST', body: f });
    toast(u ? 'הפרטים עודכנו' : 'המשתמשת נוספה'); onDone(); onClose();
  });
  return (
    <Modal title={u ? `עריכת ${u.name}` : 'משתמשת חדשה'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div className="form-grid">
          <Field label="שם"><input value={f.name} onChange={set('name')} required autoFocus /></Field>
          <Field label="שם משתמש"><input value={f.username} onChange={set('username')} required disabled={!!u} dir="ltr" /></Field>
          <Field label="טלפון"><input value={f.phone} onChange={set('phone')} /></Field>
          <Field label="תפקיד">
            <select value={f.role} onChange={set('role')}>{Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Field>
          <Field label={u ? 'סיסמה חדשה (ריק = ללא שינוי)' : 'סיסמה (לפחות 6 תווים)'} wide>
            <input type="password" autoComplete="new-password" value={f.password} onChange={set('password')} required={!u} minLength={6} />
          </Field>
        </div>
        <ErrorBox error={error} />
        <div className="modal-foot"><button className="btn primary" disabled={busy}>שמירה</button><button type="button" className="btn" onClick={onClose}>ביטול</button></div>
      </form>
    </Modal>
  );
}

export default function Team() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, reload } = useData('/users');
  const [modal, setModal] = useState(null);

  const patch = async (u, body, msg) => {
    try { await api(`/users/${u.id}`, { method: 'PATCH', body }); toast(msg); reload(); }
    catch (e) { toast(e.message); }
  };

  return (
    <>
      <TopBar subtitle="מנהלת בלבד" title="צוות והרשאות" />
      <div className="row"><button className="btn primary" onClick={() => setModal('new')}><Icon name="plus" size={18} stroke={2} />משתמשת חדשה</button></div>
      <ErrorBox error={error} />
      <section className="card">
        {!data ? <Loading /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>שם</th><th>תפקיד</th><th>שם משתמש</th><th>פאות פתוחות</th><th>תורים היום</th><th>מצב</th><th /></tr></thead>
            <tbody>{data.map((u) => (
              <tr key={u.id} style={{ opacity: u.active ? 1 : 0.5 }}>
                <td><div className="row" style={{ flexWrap: 'nowrap' }}><Avatar name={u.name} size={34} />{u.name}</div></td>
                <td>{ROLE_LABELS[u.role]}</td><td className="muted ltr" style={{ textAlign: 'right' }}>{u.username}</td>
                <td>{u.role === 'WIGMAKER' ? u.openTickets : '—'}</td>
                <td>{u.role === 'WIGMAKER' ? u.appointmentsToday : '—'}</td>
                <td>{!u.active ? <span className="pill bad">מושבתת</span> : u.onVacation ? <span className="pill warn">בחופש מ־{date(u.vacationSince)}</span> : <span className="pill ok">פעילה</span>}</td>
                <td>
                  <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
                    <button className="btn small" onClick={() => setModal(u)}>עריכה</button>
                    {u.role === 'WIGMAKER' && u.active && (
                      <button className="btn small" onClick={() => patch(u, { onVacation: !u.onVacation }, u.onVacation ? `${u.name} חזרה לעבודה` : `${u.name} סומנה בחופש`)}>
                        {u.onVacation ? 'חזרה מחופש' : 'חופש / מחלה'}
                      </button>
                    )}
                    {u.id !== user.id && (
                      <button className="btn small ghost" onClick={() => patch(u, { active: !u.active }, u.active ? 'המשתמשת הושבתה' : 'המשתמשת הופעלה')}>
                        {u.active ? 'השבתה' : 'הפעלה'}
                      </button>
                    )}
                  </div>
                </td>
              </tr>))}</tbody>
          </table></div>
        )}
      </section>
      <section className="card">
        <div className="card-head"><span className="icon-tile"><Icon name="shield" /></span><h2>טבלת הרשאות</h2></div>
        <div className="table-wrap"><table>
          <thead><tr><th>הרשאה</th><th>מנהלת</th><th>מזכירות</th><th>פאניות</th></tr></thead>
          <tbody>{PERMISSIONS.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={i ? 'small' : ''}>{c}</td>)}</tr>)}</tbody>
        </table></div>
        <p className="small muted" style={{ margin: '12px 0 0' }}>פאנית בחופש מעל 3 ימים – הפאות שלה מופיעות בהתראות להעברה לפאנית שנמצאת בסלון.</p>
      </section>
      {modal === 'new' && <UserForm onClose={() => setModal(null)} onDone={reload} />}
      {modal && modal !== 'new' && <UserForm u={modal} onClose={() => setModal(null)} onDone={reload} />}
    </>
  );
}
