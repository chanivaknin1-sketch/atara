// טפסים שמשמשים בכמה מסכים: קליטת פאה, כרטיס פאה, תור, תשלום
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { useData, useSubmit, useToast, useAuth } from '../hooks.js';
import { Modal, Field, ErrorBox, CustomerPicker, TicketStatus, Loading } from './ui.jsx';
import {
  SERVICE_LABELS, TICKET_STATUS, PAYMENT_METHODS, PAYMENT_KINDS, money, date, toInputDate, addDays, time,
} from '../format.js';

const SERVICE_DAYS = { WASH: 2, REPAIR: 7, ADJUST: 7, CUSTOM_ORDER: 28 };

// בחירת פאנית לפי עומס
function WigmakerSelect({ value, onChange, allowEmpty = true }) {
  const { data } = useData('/users');
  const makers = (data ?? []).filter((u) => u.role === 'WIGMAKER' && u.active);
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      {allowEmpty && <option value="">ללא שיוך</option>}
      {makers.map((w) => (
        <option key={w.id} value={w.id} disabled={w.onVacation}>
          {w.name} · {w.openTickets} פאות פתוחות{w.onVacation ? ' · בחופש' : ''}
        </option>
      ))}
    </select>
  );
}

// ---------- קליטת פאה ----------
export function TicketForm({ onClose, onDone, customer: initialCustomer }) {
  const toast = useToast();
  const [customer, setCustomer] = useState(initialCustomer ?? null);
  const [f, setF] = useState({ service: 'WASH', description: '', wigmakerId: null, price: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const { run, busy, error } = useSubmit(async () => {
    if (!customer) throw new Error('יש לבחור לקוחה');
    const t = await api('/tickets', { method: 'POST', body: { ...f, customerId: customer.id } });
    toast(`פאה #${t.number} נקלטה · מוכנה משוער ${date(t.dueAt)}`);
    onDone?.(t); onClose();
  });
  return (
    <Modal title="קליטת פאה לטיפול" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(); }} className="stack" style={{ gap: 14 }}>
        <Field label="לקוחה"><CustomerPicker value={customer} onChange={setCustomer} autoFocus={!initialCustomer} /></Field>
        <div className="form-grid">
          <Field label="סוג שירות">
            <select value={f.service} onChange={set('service')}>
              {Object.entries(SERVICE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="פאנית"><WigmakerSelect value={f.wigmakerId} onChange={set('wigmakerId')} /></Field>
          <Field label="מחיר (₪)"><input type="number" min="0" inputMode="numeric" value={f.price} onChange={set('price')} /></Field>
          <Field label="תאריך מוכנות משוער">
            <input value={date(addDays(new Date(), SERVICE_DAYS[f.service]))} readOnly />
          </Field>
          <Field label="תיאור העבודה" wide><input value={f.description} onChange={set('description')} placeholder="לדוגמה: קיצור ודילול" /></Field>
          <Field label="הערות" wide><textarea value={f.notes} onChange={set('notes')} /></Field>
        </div>
        <ErrorBox error={error} />
        <div className="modal-foot">
          <button className="btn primary" disabled={busy}>קליטה והפקת מספר פאה</button>
          <button type="button" className="btn" onClick={onClose}>ביטול</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------- כרטיס פאה ----------
export function TicketDetail({ ticketId, onClose, onChanged }) {
  const toast = useToast();
  const { user } = useAuth();
  const { data: t, reload, error: loadErr } = useData(`/tickets/${ticketId}`);
  const [edit, setEdit] = useState(null);
  const [paying, setPaying] = useState(false);
  useEffect(() => { if (t) setEdit({ wigmakerId: t.wigmaker?.id ?? null, price: t.price, status: t.status, description: t.description ?? '', notes: t.notes ?? '' }); }, [t]);

  const { run, busy, error } = useSubmit(async (body, msg) => {
    await api(`/tickets/${ticketId}`, { method: 'PATCH', body });
    toast(msg ?? 'הפאה עודכנה');
    await reload(); onChanged?.();
  });

  if (!t || !edit) return <Modal title="כרטיס פאה" onClose={onClose}>{loadErr ? <ErrorBox error={loadErr} /> : <Loading />}</Modal>;
  const set = (k) => (e) => setEdit({ ...edit, [k]: e?.target ? e.target.value : e });

  return (
    <Modal title={`פאה #${t.number}`} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="row">
          <TicketStatus ticket={t} />
          <span className="pill plain">{t.serviceLabel}</span>
          <span className="spacer" />
          <span className="small muted">נקלטה {date(t.receivedAt)} · יעד {date(t.dueAt)}</span>
        </div>
        <div className="list-row">
          <span><strong>{t.customer.name}</strong> · <a href={`tel:${t.customer.phone}`} className="ltr">{t.customer.phone}</a></span>
          {t.balance > 0 ? <span className="pill pink">יתרה {money(t.balance)}</span> : t.price > 0 ? <span className="pill ok">שולם</span> : null}
        </div>
        <div className="form-grid">
          <Field label="פאנית"><WigmakerSelect value={edit.wigmakerId} onChange={set('wigmakerId')} /></Field>
          <Field label="סטטוס">
            <select value={edit.status} onChange={set('status')}>
              {Object.entries(TICKET_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field label="מחיר (₪)"><input type="number" min="0" value={edit.price} onChange={set('price')} /></Field>
          <Field label="שולם"><input value={money(t.paid)} readOnly /></Field>
          <Field label="תיאור העבודה" wide><input value={edit.description} onChange={set('description')} /></Field>
          <Field label="הערות" wide><textarea value={edit.notes} onChange={set('notes')} /></Field>
        </div>
        {t.status === 'DAMAGED' && <div className="error-box">הפאה סומנה כפגומה. המנהלת קיבלה התראה.</div>}
        <ErrorBox error={error} />
        <div className="modal-foot" style={{ flexWrap: 'wrap' }}>
          <button className="btn primary" disabled={busy} onClick={() => run({ ...edit })}>שמירה</button>
          {t.status === 'READY' && (
            <button className="btn pink" disabled={busy} onClick={() => (t.balance > 0 ? setPaying(true) : run({ status: 'DELIVERED' }, `פאה #${t.number} נמסרה`))}>
              {t.balance > 0 ? `גבייה ומסירה (${money(t.balance)})` : 'סימון כנמסרה'}
            </button>
          )}
          {t.balance > 0 && t.status !== 'READY' && <button className="btn" onClick={() => setPaying(true)}>קבלת תשלום</button>}
          <button className="btn" onClick={onClose}>סגירה</button>
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          {user.role === 'MANAGER' ? 'הפקת חשבונית תתבצע דרך שירות החשבוניות לאחר החיבור אליו.' : ''}
        </p>
      </div>
      {paying && (
        <PaymentForm
          customer={t.customer} target={{ type: 'ticket', id: t.id }} amount={t.balance}
          onClose={() => setPaying(false)}
          onDone={async () => {
            if (t.status === 'READY') await run({ status: 'DELIVERED' }, `התשלום נקלט ופאה #${t.number} נמסרה`);
            else { await reload(); onChanged?.(); }
          }}
        />
      )}
    </Modal>
  );
}

// ---------- תור ----------
const SERVICE_SUGGESTIONS = ['חפיפה וסירוק', 'תיקון', 'התאמה', 'קיצור ודילול', 'צביעה', 'איסוף פאה', 'התאמת פאה חדשה', 'מדידה'];

export function AppointmentForm({ appointment, customer: presetCustomer, defaultDate, onClose, onDone }) {
  const toast = useToast();
  const a = appointment;
  const [customer, setCustomer] = useState(a?.customer ?? presetCustomer ?? null);
  const [f, setF] = useState({
    service: a?.service ?? '',
    day: toInputDate(a?.startsAt ?? defaultDate ?? new Date()),
    hour: a ? time(a.startsAt) : '10:00',
    durationMin: a?.durationMin ?? 30,
    wigmakerId: a?.wigmaker?.id ?? null,
    status: a?.status ?? 'SCHEDULED',
    notes: a?.notes ?? '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const { run, busy, error } = useSubmit(async (del) => {
    if (del) {
      if (!window.confirm('למחוק את התור?')) return;
      await api(`/appointments/${a.id}`, { method: 'DELETE' });
      toast('התור נמחק'); onDone?.(); onClose(); return;
    }
    if (!customer) throw new Error('יש לבחור לקוחה');
    const [h, m] = f.hour.split(':').map(Number);
    const startsAt = new Date(f.day); startsAt.setHours(h, m, 0, 0);
    const body = { customerId: customer.id, service: f.service, startsAt: startsAt.toISOString(), durationMin: Number(f.durationMin), wigmakerId: f.wigmakerId, notes: f.notes };
    if (a) await api(`/appointments/${a.id}`, { method: 'PATCH', body: { ...body, status: f.status } });
    else await api('/appointments', { method: 'POST', body });
    toast(a ? 'התור עודכן' : 'התור נקבע'); onDone?.(); onClose();
  });
  return (
    <Modal title={a ? 'עריכת תור' : 'תור חדש'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(false); }} className="stack" style={{ gap: 14 }}>
        <Field label="לקוחה"><CustomerPicker value={customer} onChange={setCustomer} autoFocus={!a} /></Field>
        <div className="form-grid">
          <Field label="סוג טיפול">
            <input list="svc" value={f.service} onChange={set('service')} required />
            <datalist id="svc">{SERVICE_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="פאנית"><WigmakerSelect value={f.wigmakerId} onChange={set('wigmakerId')} /></Field>
          <Field label="תאריך"><input type="date" value={f.day} onChange={set('day')} required /></Field>
          <Field label="שעה"><input type="time" step="900" value={f.hour} onChange={set('hour')} required /></Field>
          <Field label="משך (דקות)">
            <select value={f.durationMin} onChange={set('durationMin')}>
              {[15, 30, 45, 60, 90, 120].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </Field>
          {a && (
            <Field label="סטטוס">
              <select value={f.status} onChange={set('status')}>
                <option value="SCHEDULED">נקבע</option><option value="ARRIVED">הגיעה</option>
                <option value="DONE">הסתיים</option><option value="CANCELLED">בוטל</option>
              </select>
            </Field>
          )}
          <Field label="הערות" wide><input value={f.notes} onChange={set('notes')} /></Field>
        </div>
        <ErrorBox error={error} />
        <div className="modal-foot">
          <button className="btn primary" disabled={busy}>{a ? 'שמירה' : 'קביעת תור'}</button>
          <button type="button" className="btn" onClick={onClose}>ביטול</button>
          {a && <><span className="spacer" /><button type="button" className="btn ghost" style={{ color: 'var(--bad)' }} onClick={() => run(true)}>מחיקת תור</button></>}
        </div>
      </form>
    </Modal>
  );
}

// ---------- תשלום ----------
// target: { type: 'ticket' | 'sale', id } – אם לא נבחר, בוחרים מתוך היתרות הפתוחות של הלקוחה
export function PaymentForm({ customer: initialCustomer, target: initialTarget, amount: initialAmount, onClose, onDone }) {
  const toast = useToast();
  const [customer, setCustomer] = useState(initialCustomer ?? null);
  const [target, setTarget] = useState(initialTarget ? `${initialTarget.type}:${initialTarget.id}` : '');
  const [f, setF] = useState({ amount: initialAmount ? String(Math.round(initialAmount)) : '', method: 'CREDIT', kind: 'FULL', installmentNo: '', installmentsTotal: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const { data: details } = useData(customer && !initialTarget ? `/customers/${customer.id}` : null, [customer?.id]);

  const options = useMemo(() => {
    if (!details) return [];
    return [
      ...details.tickets.filter((t) => t.balance > 0).map((t) => ({ key: `ticket:${t.id}`, label: `${t.serviceLabel} · פאה #${t.number}`, balance: t.balance })),
      ...details.sales.filter((s) => s.balance > 0).map((s) => ({ key: `sale:${s.id}`, label: `${s.item.name}`, balance: s.balance })),
    ];
  }, [details]);

  const pickTarget = (key) => {
    setTarget(key);
    const o = options.find((x) => x.key === key);
    if (o) setF((x) => ({ ...x, amount: String(Math.round(o.balance)) }));
  };

  const { run, busy, error } = useSubmit(async () => {
    if (!customer) throw new Error('יש לבחור לקוחה');
    const [type, id] = target ? target.split(':') : [];
    await api('/payments', {
      method: 'POST',
      body: {
        ...f, customerId: customer.id,
        ticketId: type === 'ticket' ? Number(id) : undefined, saleId: type === 'sale' ? Number(id) : undefined,
      },
    });
    toast(`התשלום נקלט: ${money(Number(f.amount))} ב${PAYMENT_METHODS[f.method]}`);
    await onDone?.(); onClose();
  });

  return (
    <Modal title="קבלת תשלום" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(); }} className="stack" style={{ gap: 14 }}>
        {!initialCustomer && <Field label="לקוחה"><CustomerPicker value={customer} onChange={(c) => { setCustomer(c); setTarget(''); }} autoFocus /></Field>}
        {initialCustomer && <div className="list-row"><strong>{customer.name}</strong><span className="muted ltr">{customer.phone}</span></div>}
        {!initialTarget && customer && (
          <Field label="עבור">
            <select value={target} onChange={(e) => pickTarget(e.target.value)}>
              <option value="">תשלום כללי</option>
              {options.map((o) => <option key={o.key} value={o.key}>{o.label} · יתרה {money(o.balance)}</option>)}
            </select>
          </Field>
        )}
        <div className="form-grid">
          <Field label="סכום (₪)"><input type="number" min="1" step="1" inputMode="numeric" value={f.amount} onChange={set('amount')} required /></Field>
          <Field label="אמצעי תשלום">
            <select value={f.method} onChange={set('method')}>
              {Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="סוג">
            <select value={f.kind} onChange={set('kind')}>
              {Object.entries(PAYMENT_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          {f.kind === 'INSTALLMENT' && (
            <>
              <Field label="תשלום מספר"><input type="number" min="1" value={f.installmentNo} onChange={set('installmentNo')} /></Field>
              <Field label="מתוך"><input type="number" min="1" value={f.installmentsTotal} onChange={set('installmentsTotal')} /></Field>
            </>
          )}
          <Field label={f.method === 'CHECK' ? 'מספר צ׳ק / הערות' : 'הערות'} wide><input value={f.notes} onChange={set('notes')} /></Field>
        </div>
        <ErrorBox error={error} />
        <div className="modal-foot">
          <button className="btn primary" disabled={busy}>קליטת תשלום</button>
          <button type="button" className="btn" onClick={onClose}>ביטול</button>
        </div>
      </form>
    </Modal>
  );
}
