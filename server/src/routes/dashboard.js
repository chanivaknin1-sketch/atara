import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, allow } from '../auth.js';
import { STAFF, ROLES, SERVICES, OPEN_STATUSES } from '../constants.js';
import { str, toInt } from '../http.js';
import {
  alertsFor, openBalances, recallList, revenue, isDelayed, ticketOut, ticketInclude,
  startOfDay, startOfMonth,
} from '../logic.js';

const r = Router();

r.get('/alerts', requireAuth, async (req, res) => res.json(await alertsFor(req.user)));

// מסך ראשי. הכנסות – למנהלת בלבד.
r.get('/dashboard', requireAuth, allow(...STAFF), async (req, res) => {
  const now = new Date();
  const today = startOfDay(now);
  const tomorrow = new Date(+today + 86400000);
  const isManager = req.user.role === ROLES.MANAGER;

  const [tickets, appointmentsToday, wigmakers, balances, recall, alerts] = await Promise.all([
    prisma.wigTicket.findMany({ where: { status: { not: 'DELIVERED' } }, include: ticketInclude }),
    prisma.appointment.findMany({
      where: { startsAt: { gte: today, lt: tomorrow }, status: { not: 'CANCELLED' } },
      include: { customer: true, wigmaker: true }, orderBy: { startsAt: 'asc' },
    }),
    prisma.user.findMany({ where: { role: ROLES.WIGMAKER, active: true }, orderBy: { name: 'asc' } }),
    openBalances(),
    recallList(now),
    alertsFor(req.user),
  ]);

  const open = tickets.filter((t) => OPEN_STATUSES.includes(t.status));
  const ready = tickets.filter((t) => t.status === 'READY');
  const delayed = open.filter((t) => isDelayed(t, now));
  const statusCounts = {
    RECEIVED: open.filter((t) => t.status === 'RECEIVED' && !isDelayed(t, now)).length,
    IN_PROGRESS: open.filter((t) => t.status === 'IN_PROGRESS' && !isDelayed(t, now)).length,
    DELAYED: delayed.length,
    READY: ready.length,
  };

  const workload = wigmakers.map((w) => ({
    id: w.id, name: w.name, onVacation: w.onVacation,
    openTickets: open.filter((t) => t.wigmakerId === w.id).length,
    appointmentsToday: appointmentsToday.filter((a) => a.wigmakerId === w.id).length,
  }));

  const result = {
    appointmentsToday: appointmentsToday.map((a) => ({
      id: a.id, startsAt: a.startsAt, durationMin: a.durationMin, service: a.service, status: a.status,
      customer: { id: a.customer.id, name: a.customer.name, phone: a.customer.phone },
      wigmaker: a.wigmaker ? { id: a.wigmaker.id, name: a.wigmaker.name } : null,
    })),
    tickets: { open: open.length, statusCounts, ready: ready.map((t) => ticketOut(t, req.user)) },
    workload,
    unassigned: open.filter((t) => !t.wigmakerId).length,
    balances: { total: balances.total, rows: balances.rows.slice(0, 6), count: balances.rows.length },
    recall: recall.slice(0, 6),
    recallCount: recall.length,
    alerts,
  };

  if (isManager) {
    // השוואה הוגנת: מתחילת החודש עד היום, מול אותה תקופה בחודש הקודם
    const prevStart = startOfMonth(now, -1);
    const samePointPrev = new Date(Math.min(+startOfMonth(now), +prevStart + (+tomorrow - +startOfMonth(now))));
    const [day, month, prevMonth, prevToDate] = await Promise.all([
      revenue(today, tomorrow),
      revenue(startOfMonth(now), startOfMonth(now, 1)),
      revenue(prevStart, startOfMonth(now)),
      revenue(prevStart, samePointPrev),
    ]);
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const from = startOfMonth(now, -i);
      months.push({ month: from.toISOString(), amount: (await revenue(from, startOfMonth(now, -i + 1))).amount });
    }
    result.revenue = {
      today: day.amount, todayCount: day.count, month: month.amount, prevMonth: prevMonth.amount,
      prevToDate: prevToDate.amount,
      changePct: prevToDate.amount ? Math.round(((month.amount - prevToDate.amount) / prevToDate.amount) * 100) : null,
      months,
    };
  }
  res.json(result);
});

// דוחות הכנסות – מנהלת בלבד
r.get('/reports', requireAuth, allow(ROLES.MANAGER), async (req, res) => {
  const now = new Date();
  const months = Math.min(24, Math.max(1, toInt(req.query.months) ?? 6));
  const from = startOfMonth(now, -(months - 1));
  const payments = await prisma.payment.findMany({
    where: { createdAt: { gte: from } },
    include: { ticket: { include: { wigmaker: true } }, sale: { include: { item: true } } },
  });
  const byMonth = {};
  for (let i = months - 1; i >= 0; i--) byMonth[startOfMonth(now, -i).toISOString()] = 0;
  const byService = {}; const byWigmaker = {}; const byMethod = {};
  for (const p of payments) {
    const m = startOfMonth(p.createdAt).toISOString();
    byMonth[m] = (byMonth[m] ?? 0) + p.amount;
    const service = p.ticket ? SERVICES[p.ticket.service]?.label
      : p.sale ? (p.sale.item.kind === 'WIG' ? 'מכירת פאות' : 'מוצרים נלווים') : 'אחר';
    byService[service] = (byService[service] ?? 0) + p.amount;
    if (p.ticket) {
      const w = p.ticket.wigmaker?.name ?? 'לא משויכת';
      byWigmaker[w] = (byWigmaker[w] ?? 0) + p.amount;
    }
    byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount;
  }
  const toRows = (o) => Object.entries(o).map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount);
  res.json({
    months: Object.entries(byMonth).map(([month, amount]) => ({ month, amount })),
    byService: toRows(byService), byWigmaker: toRows(byWigmaker), byMethod: toRows(byMethod),
    total: payments.reduce((s, p) => s + p.amount, 0),
  });
});

// חיפוש מהיר: לקוחות ופאות
r.get('/search', requireAuth, allow(...STAFF), async (req, res) => {
  const q = str(req.query.q);
  if (!q) return res.json({ customers: [], tickets: [] });
  const n = toInt(q.replace('#', ''));
  const [customers, tickets] = await Promise.all([
    prisma.customer.findMany({
      where: { OR: [{ name: { contains: q } }, { phone: { contains: q } }] }, take: 6, orderBy: { name: 'asc' },
    }),
    Number.isFinite(n)
      ? prisma.wigTicket.findMany({ where: { number: n }, include: ticketInclude, take: 3 })
      : [],
  ]);
  res.json({
    customers: customers.map((c) => ({ id: c.id, name: c.name, phone: c.phone })),
    tickets: tickets.map((t) => ticketOut(t, req.user)),
  });
});

export default r;
