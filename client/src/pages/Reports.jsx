import { useState } from 'react';
import { useData } from '../hooks.js';
import { TopBar } from '../components/Layout.jsx';
import { Icon } from '../components/icons.jsx';
import { Bars, Loading, ErrorBox } from '../components/ui.jsx';
import { money, PAYMENT_METHODS } from '../format.js';

const monthLong = (d) => new Date(d).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });

export default function Reports() {
  const [months, setMonths] = useState(6);
  const { data, error } = useData(`/reports?months=${months}`);
  return (
    <>
      <TopBar subtitle="מנהלת בלבד" title="דוחות הכנסות" />
      <div className="row">
        <div className="segmented" role="group" aria-label="תקופה">
          {[3, 6, 12].map((m) => <button key={m} type="button" className={months === m ? 'on' : ''} onClick={() => setMonths(m)}>{m} חודשים</button>)}
        </div>
        <span className="spacer" />
        {data && <span className="pill info">סה״כ {money(data.total)}</span>}
      </div>
      <ErrorBox error={error} />
      {!data ? <Loading /> : (
        <>
          <section className="card">
            <div className="card-head"><span className="icon-tile"><Icon name="chart" /></span><h2>הכנסות לפי חודש</h2></div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 220, padding: '10px 4px 0' }}>
              {data.months.map((m) => {
                const max = Math.max(...data.months.map((x) => x.amount), 1);
                return (
                  <div key={m.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
                    <span className="small" style={{ fontWeight: 600 }}>{money(m.amount)}</span>
                    <div style={{ width: '100%', maxWidth: 56, height: `${(m.amount / max) * 150}px`, minHeight: 4, borderRadius: '14px 14px 6px 6px', background: 'var(--purple)' }} />
                    <span className="small muted">{monthLong(m.month)}</span>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="grid">
            <div className="card"><div className="card-head"><h2>לפי שירות</h2></div><Bars rows={data.byService} format={money} /></div>
            <div className="card"><div className="card-head"><h2>לפי פאנית (טיפולים)</h2></div><Bars rows={data.byWigmaker} format={money} /></div>
            <div className="card"><div className="card-head"><h2>לפי אמצעי תשלום</h2></div><Bars rows={data.byMethod.map((r) => ({ ...r, label: PAYMENT_METHODS[r.label] ?? r.label }))} format={money} /></div>
          </section>
        </>
      )}
    </>
  );
}
