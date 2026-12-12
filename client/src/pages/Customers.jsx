import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, qs } from '../api.js';
import { useData, useSubmit, useToast } from '../hooks.js';
import { TopBar } from '../components/Layout.jsx';
import { Icon } from '../components/icons.jsx';
import { Modal, Field, ErrorBox, Loading, Avatar, TicketStatus, ApptStatus } from '../components/ui.jsx';
import { TicketForm, AppointmentForm, PaymentForm, TicketDetail } from '../components/forms.jsx';
import { SaleForm } from './Inventory.jsx';
import { date, money, time, PAYMENT_METHODS, PAYMENT_KINDS } from '../format.js';

function CustomerForm({ customer, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({
    name: customer?.name ?? '', phone: customer?.phone ?? '', address: customer?.address ?? '',
    headSize: customer?.headSize ?? '', preferences: customer?.preferences ?? '', recallDays: customer?.recallDays ?? '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const { run, busy, error } = useSubmit(async () => {
    const c = customer
      ? await api(`/customers/${customer.id}`, { method: 'PATCH', body: f })
      : await api('/customers', { method: 'POST', body: f });
    toast(customer ? 'פרטי הלקוחה עודכנו' : 'הלקוחה נוספה');
    onDone?.(c); onClose();
  });
  return (
    <Modal title={customer ? 'עריכת לקוחה' : 'לקוחה חדשה'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div className="form-grid">
          <Field label="שם מלא"><input value={f.name} onChange={set('name')} required autoFocus /></Field>
          <Field label="טלפון"><input value={f.phone} onChange={set('phone')} required inputMode="tel" /></Field>
          <Field label="כתובת" wide><input value={f.address} onChange={set('address')} /></Field>
          <Field label="מידת ראש"><input value={f.headSize} onChange={set('headSize')} /></Field>
          <Field label="תדירות טיפול קבועה (ימים)"><input type="number" min="1" value={f.recallDays} onChange={set('recallDays')} placeholder="ריק = לא קבועה" /></Field>
          <Field label="העדפות" wide><textarea value={f.preferences} onChange={set('preferences')} /></Field>
        </div>
        <ErrorBox error={error} />
        <div className="modal-foot">
          <button className="btn primary" disabled={busy}>שמירה</button>
          <button type="button" className="btn" onClick={onClose}>ביטול</button>
        </div>
      </form>
    </Modal>
  );
}

function CustomerCard({ id, onClose, onChanged }) {
  const { data: c, error, reload } = useData(`/customers/${id}`);
  const [modal, setModal] = useState(null);
  const done = () => { reload(); onChanged(); };
  if (!c) return <Modal title="כרטיס לקוחה" onClose={onClose}>{error ? <ErrorBox error={error} /> : <Loading />}</Modal>;
  const close = () => setModal(null);
  return (
    <Modal title={c.name} onClose={onClose} wide>
      <div className="stack" style={{ gap: 18 }}>
        <div className="row">
          <a href={`tel:${c.phone}`} className="btn small"><Icon name="phone" size={16} /><span className="ltr">{c.phone}</span></a>
          <button className="btn small" onClick={() => setModal('edit')}>עריכת פרטים</button>
          <button className="btn small" onClick={() => setModal('appt')}>תור חדש</button>
          <button className="btn small" onClick={() => setModal('ticket')}>קליטת פאה</button>
          <button className="btn small" onClick={() => setModal('sale')}>מכירה</button>
          <button className="btn small" onClick={() => setModal('pay')}>קבלת תשלום</button>
          <span className="spacer" />
          {c.balance > 0 ? <span className="pill pink">חוב {money(c.balance)}</span> : <span className="pill ok">אין חוב</span>}
        </div>
        <div className="form-grid">
          <div><div className="small muted">כתובת</div>{c.address ?? '—'}</div>
          <div><div className="small muted">מידת ראש</div>{c.headSize ?? '—'}</div>
          <div><div className="small muted">לקוחה קבועה</div>{c.recallDays ? `כל ${c.recallDays} ימים` : 'לא'}</div>
          <div><div className="small muted">לקוחה מאז</div>{date(c.createdAt)}</div>
          <div className="wide"><div className="small muted">העדפות</div>{c.preferences ?? '—'}</div>
        </div>

        <section>
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>טיפולים בפאות</h3>
          <div className="table-wrap"><table>
            <thead><tr><th>פאה</th><th>שירות</th><th>נקלטה</th><th>פאנית</th><th>סטטוס</th><th>מחיר</th><th>יתרה</th></tr></thead>
            <tbody>{c.tickets.map((t) => (
              <tr key={t.id} className="clickable" onClick={() => setModal({ ticket: t.id })}>
                <td>#{t.number}</td><td>{t.serviceLabel}</td><td>{date(t.receivedAt)}</td><td>{t.wigmaker?.name ?? '—'}</td>
                <td><TicketStatus ticket={t} /></td><td>{money(t.price)}</td><td>{t.balance > 0 ? money(t.balance) : '—'}</td>
              </tr>))}</tbody>
          </table>{!c.tickets.length && <div className="empty">אין טיפולים</div>}</div>
        </section>

        <section>
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>קניות</h3>
          <div className="table-wrap"><table>
            <thead><tr><th>תאריך</th><th>פריט</th><th>מחיר</th><th>שולם</th><th>סטטוס</th><th /></tr></thead>
            <tbody>{c.sales.map((s) => (
              <tr key={s.id}>
                <td>{date(s.createdAt)}</td><td>{s.item.name}{s.quantity > 1 ? ` ×${s.quantity}` : ''}</td><td>{money(s.price)}</td><td>{money(s.paid)}</td>
                <td>{s.status === 'COMPLETED' ? <span className="pill ok">הושלמה</span> : <span className="pill info">פתוחה</span>}</td>
                <td><CompleteSale sale={s} onDone={done} /></td>
              </tr>))}</tbody>
          </table>{!c.sales.length && <div className="empty">אין קניות</div>}</div>
        </section>

        <div className="grid">
          <section>
            <h3 style={{ fontSize: 15, marginBottom: 8 }}>תורים</h3>
            <div className="stack">{c.appointments.slice(0, 6).map((a) => (
              <div key={a.id} className="list-row small"><span>{date(a.startsAt)} {time(a.startsAt)} · {a.service}</span><ApptStatus status={a.status} /></div>
            ))}{!c.appointments.length && <div className="empty">אין תורים</div>}</div>
          </section>
          <section>
            <h3 style={{ fontSize: 15, marginBottom: 8 }}>תשלומים</h3>
            <div className="stack">{c.payments.slice(0, 6).map((p) => (
              <div key={p.id} className="list-row small"><span>{date(p.createdAt)} · {PAYMENT_METHODS[p.method]} · {PAYMENT_KINDS[p.kind]}</span><strong>{money(p.amount)}</strong></div>
            ))}{!c.payments.length && <div className="empty">אין תשלומים</div>}</div>
          </section>
        </div>
      </div>
      {modal === 'edit' && <CustomerForm customer={c} onClose={close} onDone={done} />}
      {modal === 'appt' && <AppointmentForm customer={c} onClose={close} onDone={done} />}
      {modal === 'ticket' && <TicketForm customer={c} onClose={close} onDone={done} />}
      {modal === 'sale' && <SaleForm customer={c} onClose={close} onDone={done} />}
      {modal === 'pay' && <PaymentForm customer={c} onClose={close} onDone={done} />}
      {modal?.ticket && <TicketDetail ticketId={modal.ticket} onClose={close} onChanged={done} />}
    </Modal>
  );
}

function CompleteSale({ sale, onDone }) {
  const toast = useToast();
  if (sale.status === 'COMPLETED') return null;
  const go = async () => {
    try { await api(`/sales/${sale.id}/complete`, { method: 'POST' }); toast('המכירה הושלמה והפריט ירד מהמלאי'); onDone(); }
    catch (e) { toast(e.message); }
  };
  return <button className="btn small" onClick={go} disabled={sale.balance > 0} title={sale.balance > 0 ? `נותרה יתרה ${money(sale.balance)}` : ''}>סגירת מכירה</button>;
}

export default function Customers() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState(params.get('recall') ? 'recall' : 'all');
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const { data, error, reload } = useData(`/customers${qs({ q })}`);
  const { data: recall, reload: reloadRecall } = useData('/customers/recall');

  useEffect(() => {
    const id = params.get('id');
    if (id) { setOpen(Number(id)); setParams({}, { replace: true }); }
  }, [params, setParams]);

  return (
    <>
      <TopBar subtitle="כרטיסי לקוחה" title="לקוחות" />
      <div className="row">
        <button className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" size={18} stroke={2} />לקוחה חדשה</button>
        <div className="segmented" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>כל הלקוחות</button>
          <button type="button" role="tab" aria-selected={tab === 'recall'} className={tab === 'recall' ? 'on' : ''} onClick={() => setTab('recall')}>לזימון {recall ? `(${recall.length})` : ''}</button>
        </div>
        <span className="spacer" />
        {tab === 'all' && <input className="input" style={{ width: 260 }} type="search" aria-label="חיפוש" placeholder="חיפוש לפי שם או טלפון" value={q} onChange={(e) => setQ(e.target.value)} />}
      </div>
      <ErrorBox error={error} />
      <section className="card">
        {tab === 'all' ? (!data ? <Loading /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>לקוחה</th><th>טלפון</th><th>כתובת</th><th>ביקור אחרון</th><th>פאות פתוחות</th><th>חוב</th></tr></thead>
            <tbody>{data.map((c) => (
              <tr key={c.id} className="clickable" onClick={() => setOpen(c.id)}>
                <td><div className="row" style={{ flexWrap: 'nowrap' }}><Avatar name={c.name} size={34} />{c.name}{c.recallDays ? <span className="pill plain">קבועה</span> : null}</div></td>
                <td className="ltr" style={{ textAlign: 'right' }}>{c.phone}</td><td className="muted">{c.address ?? '—'}</td>
                <td>{date(c.lastVisit)}</td><td>{c.openTickets || '—'}</td>
                <td>{c.balance > 0 ? <strong style={{ color: 'var(--pink-text)' }}>{money(c.balance)}</strong> : '—'}</td>
              </tr>))}</tbody>
          </table>{!data.length && <div className="empty">לא נמצאו לקוחות</div>}</div>
        )) : (!recall ? <Loading /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>לקוחה</th><th>טלפון</th><th>תדירות</th><th>ביקור אחרון</th><th>מועד זימון</th><th /></tr></thead>
            <tbody>{recall.map((c) => (
              <tr key={c.id} className="clickable" onClick={() => setOpen(c.id)}>
                <td>{c.name}</td><td className="ltr" style={{ textAlign: 'right' }}>{c.phone}</td><td>כל {c.recallDays} ימים</td>
                <td>{date(c.lastVisit)}</td>
                <td>{c.overdueDays ? <span className="pill warn">באיחור {c.overdueDays} ימים</span> : date(c.dueAt)}</td>
                <td><a className="btn small" href={`tel:${c.phone}`} onClick={(e) => e.stopPropagation()}><Icon name="phone" size={16} />התקשרות</a></td>
              </tr>))}</tbody>
          </table>{!recall.length && <div className="empty">אין לקוחות לזימון השבוע</div>}</div>
        ))}
      </section>
      {adding && <CustomerForm onClose={() => setAdding(false)} onDone={(c) => { reload(); setOpen(c.id); }} />}
      {open && <CustomerCard id={open} onClose={() => setOpen(null)} onChanged={() => { reload(); reloadRecall(); }} />}
    </>
  );
}
