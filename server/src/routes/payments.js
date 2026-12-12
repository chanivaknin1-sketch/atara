import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, allow } from '../auth.js';
import { STAFF, PAYMENT_METHODS, PAYMENT_KINDS, SERVICES } from '../constants.js';
import { bad, required, str, toInt, toNum } from '../http.js';
import { openBalances } from '../logic.js';

const r = Router();
r.use('/payments', requireAuth, allow(...STAFF));

r.get('/payments', async (req, res) => {
  const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 86400000);
  const to = req.query.to ? new Date(req.query.to) : new Date(Date.now() + 86400000);
  const list = await prisma.payment.findMany({
    where: { createdAt: { gte: from, lt: to } },
    include: { customer: true, ticket: true, sale: { include: { item: true } }, createdBy: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(list.map((p) => ({
    id: p.id, amount: p.amount, method: p.method, kind: p.kind, createdAt: p.createdAt, notes: p.notes,
    installmentNo: p.installmentNo, installmentsTotal: p.installmentsTotal,
    customer: { id: p.customer.id, name: p.customer.name },
    ref: p.ticket ? `${SERVICES[p.ticket.service]?.label} · פאה #${p.ticket.number}`
      : p.sale ? `${p.sale.item.kind === 'WIG' ? 'פאה חדשה' : 'מוצר'} · ${p.sale.item.name}` : 'כללי',
    createdBy: p.createdBy?.name ?? null,
  })));
});

r.get('/payments/open', async (req, res) => res.json(await openBalances()));

r.post('/payments', async (req, res) => {
  const b = req.body ?? {};
  required(b, { customerId: 'לקוחה', amount: 'סכום', method: 'אמצעי תשלום' });
  const amount = toNum(b.amount);
  if (!(amount > 0)) throw bad('סכום לא תקין');
  if (!PAYMENT_METHODS.includes(b.method)) throw bad('אמצעי תשלום לא תקין');
  const kind = b.kind ?? 'FULL';
  if (!PAYMENT_KINDS.includes(kind)) throw bad('סוג תשלום לא תקין');
  const customerId = toInt(b.customerId);
  const ticketId = toInt(b.ticketId);
  const saleId = toInt(b.saleId);

  // התשלום חייב להיות שייך ללקוחה, ולא לעבור את היתרה
  let balance = null;
  if (ticketId) {
    const t = await prisma.wigTicket.findUnique({ where: { id: ticketId }, include: { payments: true } });
    if (!t || t.customerId !== customerId) throw bad('הפאה אינה שייכת ללקוחה');
    balance = t.price - t.payments.reduce((a, p) => a + p.amount, 0);
  } else if (saleId) {
    const s = await prisma.sale.findUnique({ where: { id: saleId }, include: { payments: true } });
    if (!s || s.customerId !== customerId) throw bad('המכירה אינה שייכת ללקוחה');
    balance = s.price - s.payments.reduce((a, p) => a + p.amount, 0);
  } else if (!(await prisma.customer.findUnique({ where: { id: customerId } }))) {
    throw bad('הלקוחה לא נמצאה');
  }
  if (balance != null && amount > balance + 0.009) throw bad(`הסכום גבוה מהיתרה (₪${balance.toFixed(0)})`);

  const p = await prisma.payment.create({
    data: {
      customerId, amount, method: b.method, kind, ticketId, saleId, notes: str(b.notes),
      installmentNo: toInt(b.installmentNo), installmentsTotal: toInt(b.installmentsTotal),
      createdById: req.user.id,
    },
  });
  res.status(201).json(p);
});

export default r;
