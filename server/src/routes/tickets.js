import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, allow } from '../auth.js';
import {
  STAFF, ROLES, SERVICES, TICKET_STATUSES, WIGMAKER_STATUSES, FIRST_TICKET_NUMBER, addDays,
} from '../constants.js';
import { bad, notFound, forbidden, required, str, toInt, toNum } from '../http.js';
import { idOf } from '../http.js';
import { ticketOut, ticketInclude } from '../logic.js';

const r = Router();
r.use('/tickets', requireAuth);

async function assertWigmaker(id) {
  if (id == null) return;
  const w = await prisma.user.findUnique({ where: { id } });
  if (!w || w.role !== ROLES.WIGMAKER || !w.active) throw bad('הפאנית שנבחרה אינה פעילה');
}

// רשימת פאות. פאנית רואה רק את שלה.
r.get('/tickets', async (req, res) => {
  const where = {};
  if (req.user.role === ROLES.WIGMAKER) where.wigmakerId = req.user.id;
  else if (req.query.wigmakerId) where.wigmakerId = toInt(req.query.wigmakerId);
  if (req.query.status) where.status = { in: String(req.query.status).split(',') };
  else if (req.query.includeDelivered !== '1') where.status = { not: 'DELIVERED' };
  const q = str(req.query.q);
  if (q && req.user.role !== ROLES.WIGMAKER) {
    const n = toInt(q.replace('#', ''));
    where.OR = [{ customer: { name: { contains: q } } }, { customer: { phone: { contains: q } } }];
    if (Number.isFinite(n)) where.OR.push({ number: n });
  }
  const tickets = await prisma.wigTicket.findMany({ where, include: ticketInclude, orderBy: { receivedAt: 'asc' } });
  res.json(tickets.map((t) => ticketOut(t, req.user)));
});

r.get('/tickets/:id', async (req, res) => {
  const t = await prisma.wigTicket.findUnique({ where: { id: idOf(req) }, include: ticketInclude });
  if (!t) throw notFound('הפאה לא נמצאה');
  if (req.user.role === ROLES.WIGMAKER && t.wigmakerId !== req.user.id) throw forbidden();
  res.json(ticketOut(t, req.user));
});

// קליטת פאה: מספר ממוחשב + תאריך מוכנות משוער לפי סוג השירות
r.post('/tickets', allow(...STAFF), async (req, res) => {
  const b = req.body ?? {};
  required(b, { customerId: 'לקוחה', service: 'סוג שירות' });
  if (!SERVICES[b.service]) throw bad('סוג שירות לא תקין');
  const customer = await prisma.customer.findUnique({ where: { id: toInt(b.customerId) } });
  if (!customer) throw bad('הלקוחה לא נמצאה');
  const wigmakerId = toInt(b.wigmakerId);
  await assertWigmaker(wigmakerId);
  const price = toNum(b.price) ?? 0;
  if (price < 0) throw bad('מחיר לא תקין');

  const t = await prisma.$transaction(async (tx) => {
    const last = await tx.wigTicket.aggregate({ _max: { number: true } });
    const number = Math.max(FIRST_TICKET_NUMBER - 1, last._max.number ?? 0) + 1;
    const now = new Date();
    return tx.wigTicket.create({
      data: {
        number, customerId: customer.id, service: b.service, description: str(b.description),
        wigmakerId, price, notes: str(b.notes), receivedAt: now,
        dueAt: b.dueAt ? new Date(b.dueAt) : addDays(now, SERVICES[b.service].days),
      },
      include: ticketInclude,
    });
  });
  res.status(201).json(ticketOut(t, req.user));
});

r.patch('/tickets/:id', async (req, res) => {
  const id = idOf(req);
  const b = req.body ?? {};
  const t = await prisma.wigTicket.findUnique({ where: { id } });
  if (!t) throw notFound('הפאה לא נמצאה');
  const data = {};

  if (req.user.role === ROLES.WIGMAKER) {
    // פאנית: רק עדכון סטטוס לפאות שלה
    if (t.wigmakerId !== req.user.id) throw forbidden('הפאה אינה משויכת אלייך');
    const extra = Object.keys(b).filter((k) => k !== 'status');
    if (extra.length) throw forbidden('פאנית יכולה לעדכן סטטוס בלבד');
    if (t.status === 'DELIVERED') throw bad('הפאה כבר נמסרה');
    if (!WIGMAKER_STATUSES.includes(b.status)) throw bad('סטטוס לא תקין');
  } else {
    if (b.service !== undefined) {
      if (!SERVICES[b.service]) throw bad('סוג שירות לא תקין');
      data.service = b.service;
    }
    if (b.wigmakerId !== undefined) {
      data.wigmakerId = toInt(b.wigmakerId);
      await assertWigmaker(data.wigmakerId);
    }
    if (b.price !== undefined) {
      data.price = toNum(b.price) ?? 0;
      if (data.price < 0) throw bad('מחיר לא תקין');
    }
    if (b.description !== undefined) data.description = str(b.description);
    if (b.notes !== undefined) data.notes = str(b.notes);
    if (b.dueAt !== undefined) data.dueAt = new Date(b.dueAt);
    if (b.status !== undefined && !TICKET_STATUSES.includes(b.status)) throw bad('סטטוס לא תקין');
  }

  if (b.status !== undefined && b.status !== t.status) {
    data.status = b.status;
    if (b.status === 'READY') data.readyAt = new Date();
    if (b.status === 'DELIVERED') data.deliveredAt = new Date();
    if (['RECEIVED', 'IN_PROGRESS'].includes(b.status)) { data.readyAt = null; data.deliveredAt = null; }
  }
  const updated = await prisma.wigTicket.update({ where: { id }, data, include: ticketInclude });
  res.json(ticketOut(updated, req.user));
});

export default r;
