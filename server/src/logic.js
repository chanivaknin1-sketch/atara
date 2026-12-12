// לוגיקה עסקית משותפת: יתרות, עיכובים, התראות, זימון לקוחות קבועות
import { prisma } from './db.js';
import {
  SERVICES, OPEN_STATUSES, DELAY_DAYS, LOW_STOCK, VACATION_REASSIGN_DAYS, STAFF,
  daysBetween, addDays,
} from './constants.js';

const sum = (arr) => arr.reduce((s, p) => s + p.amount, 0);

// פאה מתעכבת: אחרי שבוע מיום הקליטה. בהזמנה מספק (שלוקחת שבועות) – כשעבר תאריך היעד.
export function isDelayed(t, now = new Date()) {
  if (!OPEN_STATUSES.includes(t.status)) return false;
  if (t.service === 'CUSTOM_ORDER') return new Date(t.dueAt) < now;
  return daysBetween(t.receivedAt, now) >= DELAY_DAYS;
}

// פלט כרטיס פאה. פאנית לא רואה מחיר ותשלום, ומהלקוחה רק שם וטלפון.
export function ticketOut(t, user) {
  const now = new Date();
  const out = {
    id: t.id,
    number: t.number,
    service: t.service,
    serviceLabel: SERVICES[t.service]?.label ?? t.service,
    description: t.description,
    status: t.status,
    receivedAt: t.receivedAt,
    dueAt: t.dueAt,
    readyAt: t.readyAt,
    deliveredAt: t.deliveredAt,
    notes: t.notes,
    daysOpen: daysBetween(t.receivedAt, t.deliveredAt ?? now),
    delayed: isDelayed(t, now),
    customer: t.customer ? { id: t.customer.id, name: t.customer.name, phone: t.customer.phone } : null,
    wigmaker: t.wigmaker ? { id: t.wigmaker.id, name: t.wigmaker.name, onVacation: t.wigmaker.onVacation } : null,
  };
  if (STAFF.includes(user.role)) {
    const paid = t.payments ? sum(t.payments) : 0;
    Object.assign(out, { price: t.price, paid, balance: Math.max(0, t.price - paid) });
  }
  return out;
}

export const ticketInclude = { customer: true, wigmaker: true, payments: true };

// יתרות פתוחות: פאות בטיפול ומכירות שעוד לא שולמו במלואן
export async function openBalances() {
  const [tickets, sales] = await Promise.all([
    prisma.wigTicket.findMany({ where: { price: { gt: 0 } }, include: { customer: true, payments: true } }),
    prisma.sale.findMany({ include: { customer: true, item: true, payments: true } }),
  ]);
  const rows = [];
  for (const t of tickets) {
    const paid = sum(t.payments);
    if (t.price - paid > 0.009) rows.push({
      type: 'ticket', refId: t.id, customer: { id: t.customer.id, name: t.customer.name, phone: t.customer.phone },
      label: `${SERVICES[t.service]?.label ?? t.service} · פאה #${t.number}`,
      total: t.price, paid, balance: t.price - paid, status: t.status, date: t.receivedAt,
    });
  }
  for (const s of sales) {
    const paid = sum(s.payments);
    const lastInstallment = s.payments.filter((p) => p.installmentsTotal).at(-1);
    if (s.price - paid > 0.009) rows.push({
      type: 'sale', refId: s.id, customer: { id: s.customer.id, name: s.customer.name, phone: s.customer.phone },
      label: `${s.item.kind === 'WIG' ? 'פאה חדשה' : 'מוצר'} · ${s.item.name}` +
        (lastInstallment ? ` · תשלום ${lastInstallment.installmentNo}/${lastInstallment.installmentsTotal}` : ''),
      total: s.price, paid, balance: s.price - paid, status: s.status, date: s.createdAt,
    });
  }
  rows.sort((a, b) => b.balance - a.balance);
  return { total: rows.reduce((s, r) => s + r.balance, 0), rows };
}

// לקוחות קבועות שהגיע הזמן לזמן (כולל השבוע הקרוב), שאין להן תור עתידי
export async function recallList(now = new Date()) {
  const customers = await prisma.customer.findMany({
    where: { recallDays: { not: null } },
    include: {
      tickets: { select: { receivedAt: true } },
      appointments: { select: { startsAt: true, status: true } },
    },
  });
  const horizon = addDays(now, 7);
  const out = [];
  for (const c of customers) {
    const visits = [
      ...c.tickets.map((t) => t.receivedAt),
      ...c.appointments.filter((a) => a.status !== 'CANCELLED' && a.startsAt <= now).map((a) => a.startsAt),
    ];
    const hasFuture = c.appointments.some((a) => a.status === 'SCHEDULED' && a.startsAt > now);
    if (hasFuture) continue;
    const last = visits.length ? new Date(Math.max(...visits.map((d) => +d))) : null;
    const dueAt = last ? addDays(last, c.recallDays) : now;
    if (dueAt <= horizon) out.push({
      id: c.id, name: c.name, phone: c.phone, recallDays: c.recallDays,
      lastVisit: last, dueAt, overdueDays: Math.max(0, daysBetween(dueAt, now)),
    });
  }
  return out.sort((a, b) => a.dueAt - b.dueAt);
}

// התראות לפעמון
export async function alertsFor(user) {
  const now = new Date();
  const mine = user.role === 'WIGMAKER' ? { wigmakerId: user.id } : {};
  const tickets = await prisma.wigTicket.findMany({
    where: { ...mine, status: { in: [...OPEN_STATUSES, 'DAMAGED'] } },
    include: { customer: true, wigmaker: true },
  });
  const alerts = [];
  for (const t of tickets) {
    if (t.status === 'DAMAGED') alerts.push({
      level: 'danger', type: 'DAMAGED', refId: t.id, text: `פאה #${t.number} סומנה כפגומה (${t.customer.name})`,
    });
    else if (isDelayed(t, now)) alerts.push({
      level: 'warning', type: 'DELAYED', refId: t.id,
      text: `פאה #${t.number} בטיפול ${daysBetween(t.receivedAt, now)} ימים (${t.customer.name})`,
    });
  }
  if (user.role === 'WIGMAKER') return alerts;

  for (const t of tickets) {
    const w = t.wigmaker;
    if (OPEN_STATUSES.includes(t.status) && w?.onVacation && w.vacationSince &&
        daysBetween(w.vacationSince, now) >= VACATION_REASSIGN_DAYS) {
      alerts.push({
        level: 'warning', type: 'REASSIGN', refId: t.id,
        text: `פאה #${t.number} ממתינה ל${w.name} (בחופש מעל ${VACATION_REASSIGN_DAYS} ימים) – להעביר`,
      });
    }
  }
  const low = await prisma.inventoryItem.findMany({ where: { quantity: { lte: LOW_STOCK } } });
  for (const i of low) alerts.push({
    level: 'info', type: 'LOW_STOCK', refId: i.id,
    text: i.quantity === 0 ? `${i.name} – אזל מהמלאי` : `${i.name} – נשארו ${i.quantity} יחידות`,
  });
  const order = { danger: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => order[a.level] - order[b.level]);
}

// סכום תשלומים בטווח תאריכים
export async function revenue(from, to) {
  const r = await prisma.payment.aggregate({
    where: { createdAt: { gte: from, lt: to } }, _sum: { amount: true }, _count: true,
  });
  return { amount: r._sum.amount ?? 0, count: r._count };
}

export const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const startOfMonth = (d = new Date(), offset = 0) => new Date(d.getFullYear(), d.getMonth() + offset, 1);
