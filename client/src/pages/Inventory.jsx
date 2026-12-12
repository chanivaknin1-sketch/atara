import { useState } from 'react';
import { api } from '../api.js';
import { useAuth, useData, useSubmit, useToast } from '../hooks.js';
import { TopBar } from '../components/Layout.jsx';
import { Icon } from '../components/icons.jsx';
import { Modal, Field, ErrorBox, Loading, CustomerPicker } from '../components/ui.jsx';
import { money, PAYMENT_METHODS } from '../format.js';

function ItemForm({ item, suppliers, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({
    kind: item?.kind ?? 'WIG', name: item?.name ?? '', color: item?.color ?? '', length: item?.length ?? '',
    hairType: item?.hairType ?? '', size: item?.size ?? '', price: item?.price ?? '', quantity: item?.quantity ?? 1,
    supplierId: item?.supplierId ?? '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const { run, busy, error } = useSubmit(async () => {
    if (item) await api(`/inventory/${item.id}`, { method: 'PATCH', body: f });
    else await api('/inventory', { method: 'POST', body: f });
    toast('המלאי עודכן'); onDone(); onClose();
  });
  const wig = f.kind === 'WIG';
  return (
    <Modal title={item ? 'עריכת פריט' : 'פריט חדש'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div className="form-grid">
          <Field label="סוג"><select value={f.kind} onChange={set('kind')}><option value="WIG">פאה</option><option value="PRODUCT">מוצר נלווה</option></select></Field>
          <Field label={wig ? 'דגם' : 'שם המוצר'}><input value={f.name} onChange={set('name')} required /></Field>
          {wig && <>
            <Field label="צבע"><input value={f.color} onChange={set('color')} /></Field>
            <Field label="אורך"><input value={f.length} onChange={set('length')} /></Field>
            <Field label="סוג שיער"><input value={f.hairType} onChange={set('hairType')} /></Field>
            <Field label="מידה"><input value={f.size} onChange={set('size')} /></Field>
          </>}
          <Field label="מחיר (₪)"><input type="number" min="0" value={f.price} onChange={set('price')} required /></Field>
          <Field label="כמות במלאי"><input type="number" min="0" value={f.quantity} onChange={set('quantity')} /></Field>
          <Field label="ספק">
            <select value={f.supplierId ?? ''} onChange={set('supplierId')}>
              <option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
        </div>
        <ErrorBox error={error} />
        <div className="modal-foot"><button className="btn primary" disabled={busy}>שמירה</button><button type="button" className="btn" onClick={onClose}>ביטול</button></div>
      </form>
    </Modal>
  );
}

function SupplierForm({ onClose, onDone }) {
  const [f, setF] = useState({ name: '', contact: '', phone: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const { run, busy, error } = useSubmit(async () => { await api('/suppliers', { method: 'POST', body: f }); onDone(); onClose(); });
  return (
    <Modal title="ספק חדש" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div className="form-grid">
          <Field label="שם הספק"><input value={f.name} onChange={set('name')} required autoFocus /></Field>
          <Field label="איש קשר"><input value={f.contact} onChange={set('contact')} /></Field>
          <Field label="טלפון"><input value={f.phone} onChange={set('phone')} /></Field>
        </div>
        <ErrorBox error={error} />
        <div className="modal-foot"><button className="btn primary" disabled={busy}>הוספה</button><button type="button" className="btn" onClick={onClose}>ביטול</button></div>
      </form>
    </Modal>
  );
}

// מכירה: בחירה מהמלאי ← מקדמה או תשלום מלא. בתשלום מלא הפריט יורד מהמלאי מיד.
export function SaleForm({ customer: initialCustomer, item: initialItem, onClose, onDone }) {
  const toast = useToast();
  const { data: items } = useData('/inventory');
  const [customer, setCustomer] = useState(initialCustomer ?? null);
  const [itemId, setItemId] = useState(initialItem?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [price, setPrice] = useState(initialItem ? String(initialItem.price) : '');
  const [pay, setPay] = useState({ amount: initialItem ? String(initialItem.price) : '', method: 'CREDIT' });
  const item = (items ?? []).find((i) => i.id === Number(itemId));
  const choose = (id) => {
    setItemId(id);
    const it = items.find((i) => i.id === Number(id));
    if (it) { setPrice(String(it.price * quantity)); setPay({ ...pay, amount: String(it.price * quantity) }); }
  };
  const { run, busy, error } = useSubmit(async () => {
    if (!customer) throw new Error('יש לבחור לקוחה');
    const s = await api('/sales', {
      method: 'POST',
      body: { customerId: customer.id, itemId: Number(itemId), quantity, price: Number(price), payment: pay.amount ? { amount: Number(pay.amount), method: pay.method } : undefined },
    });
    toast(s.status === 'COMPLETED' ? 'המכירה הושלמה והפריט ירד מהמלאי' : 'המכירה נפתחה. הפריט יירד מהמלאי בתשלום היתרה.');
    onDone?.(); onClose();
  });
  const isDeposit = pay.amount && Number(pay.amount) < Number(price);
  return (
    <Modal title="מכירה" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(); }} className="stack" style={{ gap: 14 }}>
        <Field label="לקוחה">{initialCustomer ? <input value={initialCustomer.name} readOnly /> : <CustomerPicker value={customer} onChange={setCustomer} autoFocus />}</Field>
        <div className="form-grid">
          <Field label="פריט" wide>
            <select value={itemId} onChange={(e) => choose(e.target.value)} required>
              <option value="">בחירה מהמלאי</option>
              {(items ?? []).map((i) => <option key={i.id} value={i.id} disabled={i.quantity < 1}>{i.name}{i.color ? ` · ${i.color}` : ''}{i.length ? ` · ${i.length}` : ''} · {money(i.price)} ({i.quantity} במלאי)</option>)}
            </select>
          </Field>
          <Field label="כמות"><input type="number" min="1" max={item?.quantity ?? 1} value={quantity} onChange={(e) => { const q = Number(e.target.value) || 1; setQuantity(q); if (item) setPrice(String(item.price * q)); }} /></Field>
          <Field label="מחיר כולל (₪)"><input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} required /></Field>
          <Field label="תשלום עכשיו (₪)"><input type="number" min="0" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} placeholder="ריק = ללא תשלום" /></Field>
          <Field label="אמצעי תשלום">
            <select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
              {Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        </div>
        {isDeposit && <div className="small muted">ייקלט כמקדמה. יתרה לתשלום: {money(Number(price) - Number(pay.amount))}</div>}
        <ErrorBox error={error} />
        <div className="modal-foot"><button className="btn primary" disabled={busy}>שמירת מכירה</button><button type="button" className="btn" onClick={onClose}>ביטול</button></div>
      </form>
    </Modal>
  );
}

export default function Inventory() {
  const { user } = useAuth();
  const canEdit = user.role === 'MANAGER';
  const { data, error, reload } = useData('/inventory');
  const { data: suppliers, reload: reloadSup } = useData('/suppliers');
  const [kind, setKind] = useState('WIG');
  const [modal, setModal] = useState(null);
  const close = () => setModal(null);
  const list = (data ?? []).filter((i) => i.kind === kind);
  const low = (data ?? []).filter((i) => i.lowStock);

  return (
    <>
      <TopBar subtitle={canEdit ? 'פאות, מוצרים נלווים וספקים' : 'צפייה בלבד'} title="מלאי" />
      <div className="row">
        {canEdit && <button className="btn primary" onClick={() => setModal('item')}><Icon name="plus" size={18} stroke={2} />פריט חדש</button>}
        <button className="btn" onClick={() => setModal('sale')}><Icon name="card" size={18} style={{ color: 'var(--purple)' }} />מכירה</button>
        <div className="segmented" role="tablist">
          <button type="button" className={kind === 'WIG' ? 'on' : ''} onClick={() => setKind('WIG')}>פאות</button>
          <button type="button" className={kind === 'PRODUCT' ? 'on' : ''} onClick={() => setKind('PRODUCT')}>מוצרים נלווים</button>
          <button type="button" className={kind === 'SUP' ? 'on' : ''} onClick={() => setKind('SUP')}>ספקים</button>
        </div>
        <span className="spacer" />
        {low.length > 0 && <span className="pill pink">{low.length} פריטים להזמנה</span>}
      </div>
      <ErrorBox error={error} />
      <section className="card">
        {!data ? <Loading /> : kind === 'SUP' ? (
          <>
            {canEdit && <div className="row" style={{ marginBottom: 12 }}><button className="btn small" onClick={() => setModal('sup')}><Icon name="plus" size={16} />ספק חדש</button></div>}
            <div className="table-wrap"><table>
              <thead><tr><th>ספק</th><th>איש קשר</th><th>טלפון</th><th>פריטים</th></tr></thead>
              <tbody>{(suppliers ?? []).map((s) => (
                <tr key={s.id}><td>{s.name}</td><td>{s.contact ?? '—'}</td><td className="ltr" style={{ textAlign: 'right' }}>{s.phone ?? '—'}</td><td>{s._count.items}</td></tr>
              ))}</tbody>
            </table></div>
          </>
        ) : (
          <div className="table-wrap"><table>
            <thead><tr>
              <th>{kind === 'WIG' ? 'דגם' : 'מוצר'}</th>
              {kind === 'WIG' && <><th>צבע</th><th>אורך</th><th>סוג שיער</th><th>מידה</th></>}
              <th>מחיר</th><th>במלאי</th><th>ספק</th>
            </tr></thead>
            <tbody>{list.map((i) => (
              <tr key={i.id} className={canEdit ? 'clickable' : ''} onClick={() => canEdit && setModal({ item: i })}>
                <td><strong>{i.name}</strong></td>
                {kind === 'WIG' && <><td>{i.color ?? '—'}</td><td>{i.length ?? '—'}</td><td>{i.hairType ?? '—'}</td><td>{i.size ?? '—'}</td></>}
                <td>{money(i.price)}</td>
                <td>{i.quantity === 0 ? <span className="pill bad">אזל</span> : i.lowStock ? <span className="pill warn">{i.quantity} · נמוך</span> : i.quantity}</td>
                <td className="muted">{i.supplier?.name ?? '—'}</td>
              </tr>))}</tbody>
          </table>{!list.length && <div className="empty">אין פריטים</div>}</div>
        )}
      </section>
      {modal === 'item' && <ItemForm suppliers={suppliers ?? []} onClose={close} onDone={reload} />}
      {modal?.item && <ItemForm item={modal.item} suppliers={suppliers ?? []} onClose={close} onDone={reload} />}
      {modal === 'sup' && <SupplierForm onClose={close} onDone={reloadSup} />}
      {modal === 'sale' && <SaleForm onClose={close} onDone={reload} />}
    </>
  );
}
