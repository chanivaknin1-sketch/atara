import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, allow } from '../auth.js';
import { STAFF, ROLES, LOW_STOCK, PAYMENT_METHODS } from '../constants.js';
import { bad, notFound, required, str, toInt, toNum } from '../http.js';
import { idOf } from '../http.js';

const r = Router();

// ---------- מלאי: מנהלת מנהלת, מזכירות צופות ----------
r.get('/inventory', requireAuth, allow(...STAFF), async (req, res) => {
  const items = await prisma.inventoryItem.findMany({
    include: { supplier: true }, orderBy: [{ kind: 'desc' }, { name: 'asc' }],
  });
  res.json(items.map((i) => ({ ...i, lowStock: i.quantity <= LOW_STOCK })));
});

function itemData(b, partial) {
  if (!partial) required(b, { kind: 'סוג', name: 'דגם / שם', price: 'מחיר' });
  const d = {};
  if (b.kind !== undefined) {
    if (!['WIG', 'PRODUCT'].includes(b.kind)) throw bad('סוג פריט לא תקין');
    d.kind = b.kind;
  }
  for (const k of ['name', 'color', 'length', 'hairType', 'size']) if (b[k] !== undefined) d[k] = str(b[k]);
  if (b.price !== undefined) {
    d.price = toNum(b.price);
    if (d.price == null || d.price < 0) throw bad('מחיר לא תקין');
  }
  if (b.quantity !== undefined) {
    d.quantity = toInt(b.quantity) ?? 0;
    if (d.quantity < 0) throw bad('כמות לא תקינה');
  }
  if (b.supplierId !== undefined) d.supplierId = toInt(b.supplierId);
  return d;
}

r.post('/inventory', requireAuth, allow(ROLES.MANAGER), async (req, res) => {
  const item = await prisma.inventoryItem.create({ data: itemData(req.body ?? {}, false), include: { supplier: true } });
  res.status(201).json(item);
});

r.patch('/inventory/:id', requireAuth, allow(ROLES.MANAGER), async (req, res) => {
  const id = idOf(req);
  if (!(await prisma.inventoryItem.findUnique({ where: { id } }))) throw notFound('הפריט לא נמצא');
  res.json(await prisma.inventoryItem.update({ where: { id }, data: itemData(req.body ?? {}, true), include: { supplier: true } }));
});

r.delete('/inventory/:id', requireAuth, allow(ROLES.MANAGER), async (req, res) => {
  const id = idOf(req);
  const used = await prisma.sale.count({ where: { itemId: id } });
  if (used) throw bad('לא ניתן למחוק פריט שיש לו מכירות. אפשר לאפס את הכמות.');
  await prisma.inventoryItem.delete({ where: { id } });
  res.status(204).end();
});

// ---------- ספקים ----------
r.get('/suppliers', requireAuth, allow(...STAFF), async (req, res) => {
  res.json(await prisma.supplier.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { items: true } } } }));
});

r.post('/suppliers', requireAuth, allow(ROLES.MANAGER), async (req, res) => {
  const b = req.body ?? {};
  required(b, { name: 'שם ספק' });
  res.status(201).json(await prisma.supplier.create({
    data: { name: b.name.trim(), contact: str(b.contact), phone: str(b.phone) },
  }));
});

r.patch('/suppliers/:id', requireAuth, allow(ROLES.MANAGER), async (req, res) => {
  const b = req.body ?? {};
  const data = {};
  for (const k of ['name', 'contact', 'phone']) if (b[k] !== undefined) data[k] = str(b[k]);
  res.json(await prisma.supplier.update({ where: { id: idOf(req) }, data }));
});

// ---------- מכירה ----------
// בחירה מהמלאי ← מקדמה (אם צריך) ← תשלום יתרה ← הפריט יורד מהמלאי (בסגירת המכירה)
r.post('/sales', requireAuth, allow(...STAFF), async (req, res) => {
  const b = req.body ?? {};
  required(b, { customerId: 'לקוחה', itemId: 'פריט' });
  const customer = await prisma.customer.findUnique({ where: { id: toInt(b.customerId) } });
  if (!customer) throw bad('הלקוחה לא נמצאה');
  const item = await prisma.inventoryItem.findUnique({ where: { id: toInt(b.itemId) } });
  if (!item) throw bad('הפריט לא נמצא');
  const quantity = Math.max(1, toInt(b.quantity) ?? 1);
  if (item.quantity < quantity) throw bad('אין מספיק יחידות במלאי');
  const price = toNum(b.price) ?? item.price * quantity;
  const pay = toNum(b.payment?.amount);
  if (pay != null) {
    if (pay <= 0 || pay > price + 0.009) throw bad('סכום התשלום לא תקין');
    if (!PAYMENT_METHODS.includes(b.payment.method)) throw bad('אמצעי תשלום לא תקין');
  }

  const sale = await prisma.$transaction(async (tx) => {
    const s = await tx.sale.create({ data: { customerId: customer.id, itemId: item.id, quantity, price } });
    if (pay != null) {
      const full = Math.abs(pay - price) < 0.01;
      await tx.payment.create({
        data: {
          customerId: customer.id, saleId: s.id, amount: pay, method: b.payment.method,
          kind: full ? 'FULL' : 'DEPOSIT', createdById: req.user.id,
        },
      });
      if (full) {
        await tx.inventoryItem.update({ where: { id: item.id }, data: { quantity: { decrement: quantity } } });
        return tx.sale.update({ where: { id: s.id }, data: { status: 'COMPLETED', completedAt: new Date() } });
      }
    }
    return s;
  });
  res.status(201).json(sale);
});

// סגירת מכירה: רק כשהיתרה שולמה. הפריט יורד מהמלאי.
r.post('/sales/:id/complete', requireAuth, allow(...STAFF), async (req, res) => {
  const id = idOf(req);
  const s = await prisma.sale.findUnique({ where: { id }, include: { payments: true, item: true } });
  if (!s) throw notFound('המכירה לא נמצאה');
  if (s.status === 'COMPLETED') throw bad('המכירה כבר נסגרה');
  const paid = s.payments.reduce((a, p) => a + p.amount, 0);
  if (s.price - paid > 0.009) throw bad(`נותרה יתרה של ₪${(s.price - paid).toFixed(0)} לתשלום`);
  if (s.item.quantity < s.quantity) throw bad('אין מספיק יחידות במלאי');
  const done = await prisma.$transaction([
    prisma.inventoryItem.update({ where: { id: s.itemId }, data: { quantity: { decrement: s.quantity } } }),
    prisma.sale.update({ where: { id }, data: { status: 'COMPLETED', completedAt: new Date() } }),
  ]);
  res.json(done[1]);
});

export default r;
