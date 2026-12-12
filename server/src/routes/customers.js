import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, allow } from '../auth.js';
import { STAFF, SERVICES } from '../constants.js';
import { bad, notFound, required, str, toInt } from '../http.js';
import { idOf } from '../http.js';
import { recallList, ticketOut, ticketInclude } from '../logic.js';

const r = Router();
r.use('/customers', requireAuth, allow(...STAFF));

const fields = (b) => ({
  name: b.name !== undefined ? String(b.name).trim() : undefined,
  phone: b.phone !== undefined ? String(b.phone).trim() : undefined,
  address: b.address !== undefined ? str(b.address) : undefined,
  headSize: b.headSize !== undefined ? str(b.headSize) : undefined,
  preferences: b.preferences !== undefined ? str(b.preferences) : undefined,
  recallDays: b.recallDays !== undefined ? toInt(b.recallDays) : undefined,
});

r.get('/customers', async (req, res) => {
  const q = str(req.query.q);
  const customers = await prisma.customer.findMany({
    where: q ? { OR: [{ name: { contains: q } }, { phone: { contains: q } }] } : {},
    orderBy: { name: 'asc' },
    include: {
      tickets: { select: { receivedAt: true, price: true, status: true, payments: { select: { amount: true } } } },
      sales: { select: { price: true, payments: { select: { amount: true } } } },
      appointments: { select: { startsAt: true, status: true } },
    },
  });
  const now = new Date();
  res.json(customers.map((c) => {
    const visits = [
      ...c.tickets.map((t) => +t.receivedAt),
      ...c.appointments.filter((a) => a.status !== 'CANCELLED' && a.startsAt <= now).map((a) => +a.startsAt),
    ];
    const owed = [...c.tickets, ...c.sales].reduce(
      (s, x) => s + Math.max(0, x.price - x.payments.reduce((a, p) => a + p.amount, 0)), 0);
    return {
      id: c.id, name: c.name, phone: c.phone, address: c.address, headSize: c.headSize,
      recallDays: c.recallDays, lastVisit: visits.length ? new Date(Math.max(...visits)) : null,
      openTickets: c.tickets.filter((t) => ['RECEIVED', 'IN_PROGRESS', 'READY'].includes(t.status)).length,
      balance: owed,
    };
  }));
});

r.get('/customers/recall', async (req, res) => res.json(await recallList()));

r.get('/customers/:id', async (req, res) => {
  const id = idOf(req);
  const c = await prisma.customer.findUnique({
    where: { id },
    include: {
      tickets: { include: ticketInclude, orderBy: { receivedAt: 'desc' } },
      appointments: { include: { wigmaker: true }, orderBy: { startsAt: 'desc' } },
      sales: { include: { item: true, payments: true }, orderBy: { createdAt: 'desc' } },
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!c) throw notFound('הלקוחה לא נמצאה');
  const tickets = c.tickets.map((t) => ticketOut(t, req.user));
  const sales = c.sales.map((s) => {
    const paid = s.payments.reduce((a, p) => a + p.amount, 0);
    return { id: s.id, item: s.item, quantity: s.quantity, price: s.price, status: s.status,
      createdAt: s.createdAt, paid, balance: Math.max(0, s.price - paid) };
  });
  res.json({
    id: c.id, name: c.name, phone: c.phone, address: c.address, headSize: c.headSize,
    preferences: c.preferences, recallDays: c.recallDays, createdAt: c.createdAt,
    tickets, sales,
    appointments: c.appointments.map((a) => ({
      id: a.id, service: a.service, startsAt: a.startsAt, durationMin: a.durationMin, status: a.status,
      wigmaker: a.wigmaker ? { id: a.wigmaker.id, name: a.wigmaker.name } : null,
    })),
    payments: c.payments,
    balance: tickets.reduce((s, t) => s + t.balance, 0) + sales.reduce((s, x) => s + x.balance, 0),
    services: SERVICES,
  });
});

r.post('/customers', async (req, res) => {
  const b = req.body ?? {};
  required(b, { name: 'שם', phone: 'טלפון' });
  const c = await prisma.customer.create({ data: fields(b) });
  res.status(201).json(c);
});

r.patch('/customers/:id', async (req, res) => {
  const id = idOf(req);
  const b = req.body ?? {};
  if (b.name !== undefined && !String(b.name).trim()) throw bad('שם הלקוחה חסר');
  const exists = await prisma.customer.findUnique({ where: { id } });
  if (!exists) throw notFound('הלקוחה לא נמצאה');
  res.json(await prisma.customer.update({ where: { id }, data: fields(b) }));
});

export default r;
