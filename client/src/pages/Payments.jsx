import { useState } from 'react';
import { qs } from '../api.js';
import { useData } from '../hooks.js';
import { TopBar } from '../components/Layout.jsx';
import { Icon } from '../components/icons.jsx';
import { Loading, ErrorBox } from '../components/ui.jsx';
import { PaymentForm } from '../components/forms.jsx';
import { money, date, time, PAYMENT_METHODS, PAYMENT_KINDS, toInputDate, addDays, startOfDay } from '../format.js';

export default function Payments() {
  const [tab, setTab] = useState('open');
  const [from, setFrom] = useState(toInputDate(addDays(new Date(), -30)));
  const [to, setTo] = useState(toInputDate());
  const [modal, setModal] = useState(null);
  const { data: open, error: e1, reload: r1 } = useData('/payments/open');
  const { data: list, error: e2, reload: r2 } = useData(`/payments${qs({
    from: startOfDay(new Date(from)).toISOString(), to: addDays(startOfDay(new Date(to)), 1).toISOString(),
  })}`);
  const reload = () => { r1(); r2(); };
  const total = (list ?? []).reduce((s, p) => s + p.amount, 0);
  const byMethod = Object.entries((list ?? []).reduce((o, p) => ({ ...o, [p.method]: (o[p.method] ?? 0) + p.amount }), {}));

  return (
    <>
      <TopBar subtitle="גבייה, מקדמות ותשלומים" title="תשלומים" />
      <div className="row">
        <button className="btn primary" onClick={() => setModal({})}><Icon name="plus" size={18} stroke={2} />קבלת תשלום</button>
        <div className="segmented" role="tablist">
          <button type="button" className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>יתרות פתוחות</button>
          <button type="button" className={tab === 'list' ? 'on' : ''} onClick={() => setTab('list')}>תשלומים שהתקבלו</button>
        </div>
        <span className="spacer" />
        {tab === 'open' && open && <span className="pill pink">לגבות {money(open.total)}</span>}
        {tab === 'list' && <>
          <label className="small muted" htmlFor="pf">מתאריך</label><input id="pf" type="date" className="input" style={{ width: 160 }} value={from} onChange={(e) => setFrom(e.target.value)} />
          <label className="small muted" htmlFor="pt">עד</label><input id="pt" type="date" className="input" style={{ width: 160 }} value={to} onChange={(e) => setTo(e.target.value)} />
        </>}
      </div>
      <ErrorBox error={e1 || e2} />
      {tab === 'open' ? (
        <section className="card">
          {!open ? <Loading /> : (
            <div className="table-wrap"><table>
              <thead><tr><th>לקוחה</th><th>עבור</th><th>מתאריך</th><th>סכום כולל</th><th>שולם</th><th>יתרה</th><th /></tr></thead>
              <tbody>{open.rows.map((r) => (
                <tr key={`${r.type}${r.refId}`}>
                  <td>{r.customer.name}<div className="small muted ltr" style={{ textAlign: 'right' }}>{r.customer.phone}</div></td>
                  <td>{r.label}</td><td>{date(r.date)}</td><td>{money(r.total)}</td><td>{money(r.paid)}</td>
                  <td><strong>{money(r.balance)}</strong></td>
                  <td><button className="btn small" onClick={() => setModal({ customer: r.customer, target: { type: r.type, id: r.refId }, amount: r.balance })}>גבייה</button></td>
                </tr>))}</tbody>
            </table>{!open.rows.length && <div className="empty">אין יתרות פתוחות</div>}</div>
          )}
        </section>
      ) : (
        <>
          <section className="grid">
            <div className="card"><div className="small muted">סה״כ בתקופה</div><div style={{ fontSize: 26, fontWeight: 700 }}>{money(total)}</div><div className="small muted">{list?.length ?? 0} תשלומים</div></div>
            {byMethod.map(([m, v]) => (
              <div key={m} className="card"><div className="small muted">{PAYMENT_METHODS[m]}</div><div style={{ fontSize: 22, fontWeight: 600 }}>{money(v)}</div></div>
            ))}
          </section>
          <section className="card">
            {!list ? <Loading /> : (
              <div className="table-wrap"><table>
                <thead><tr><th>תאריך</th><th>לקוחה</th><th>עבור</th><th>סוג</th><th>אמצעי</th><th>סכום</th><th>נקלט ע״י</th></tr></thead>
                <tbody>{list.map((p) => (
                  <tr key={p.id}>
                    <td>{date(p.createdAt)} <span className="muted small">{time(p.createdAt)}</span></td>
                    <td>{p.customer.name}</td><td>{p.ref}</td>
                    <td>{PAYMENT_KINDS[p.kind]}{p.installmentsTotal ? ` ${p.installmentNo}/${p.installmentsTotal}` : ''}</td>
                    <td>{PAYMENT_METHODS[p.method]}</td><td><strong>{money(p.amount)}</strong></td>
                    <td className="muted">{p.createdBy ?? '—'}</td>
                  </tr>))}</tbody>
              </table>{!list.length && <div className="empty">אין תשלומים בתקופה</div>}</div>
            )}
          </section>
        </>
      )}
      {modal && <PaymentForm customer={modal.customer} target={modal.target} amount={modal.amount} onClose={() => setModal(null)} onDone={reload} />}
    </>
  );
}
