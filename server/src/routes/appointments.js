import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, allow } from '../auth.js';
import { STAFF, ROLES, APPOINTMENT_STATUSES } from '../constants.js';
import { bad, notFound, required, str, toInt } from '../http.js';
import { idOf } from '../http.js';

const r = Router();
r.use('/appointments', requireAuth);

// פאנית רואה מהלקוחה רק שם וטלפון – וזה כל מה שהתור מחזיר
const out = (a) => ({
  id: a.id, service: a.service, startsAt: a.startsAt, durationMin: a.durationMin, status: a.status,
  notes: a.notes,
  customer: { id: a.customer.id, name: a.customer.name, phone: a.customer.phone },
  wigmaker: a.wigmaker ? { id: a.wigmaker.id, name: a.wigmaker.name } : null,
});

// יומן תורים לטווח תאריכים. פאנית רואה רק את התורים שלה.
r.get('/appointments', async (req, res) => {
  const from = req.query.from ? new Date(req.query.from) : new Date(new Date().setHours(0, 0, 0, 0));
  const to = req.query.to ? new Date(req.query.to) : new Date(from.getTime() + 86400000);
  const where = { startsAt: { gte: from, lt: to } };
  if (req.user.role === ROLES.WIGMAKER) where.wigmakerId = req.user.id;
  else if (req.query.wigmakerId) where.wigmakerId = toInt(req.query.wigmakerId);
  const list = await prisma.appointment.findMany({
    where, include: { customer: true, wigmaker: true }, orderBy: { startsAt: 'asc' },
  });
  res.json(list.map((a) => out(a, req.user)));
});

async function validate(b, partial = false) {
  const data = {};
  if (!partial || b.customerId !== undefined) {
    const c = await prisma.customer.findUnique({ where: { id: toInt(b.customerId) ?? -1 } });
    if (!c) throw bad('הלקוחה לא נמצאה');
    data.customerId = c.id;
  }
  if (b.wigmakerId !== undefined) {
    data.wigmakerId = toInt(b.wigmakerId);
    if (data.wigmakerId != null) {
      const w = await prisma.user.findUnique({ where: { id: data.wigmakerId } });
      if (!w || w.role !== ROLES.WIGMAKER) throw bad('פאנית לא תקינה');
    }
  }
  if (b.service !== undefined) data.service = String(b.service).trim();
  if (b.startsAt !== undefined) {
    const d = new Date(b.startsAt);
    if (Number.isNaN(+d)) throw bad('מועד לא תקין');
    data.startsAt = d;
  }
  if (b.durationMin !== undefined) data.durationMin = Math.max(5, toInt(b.durationMin) ?? 30);
  if (b.notes !== undefined) data.notes = str(b.notes);
  if (b.status !== undefined) {
    if (!APPOINTMENT_STATUSES.includes(b.status)) throw bad('סטטוס לא תקין');
    data.status = b.status;
  }
  return data;
}

// בדיקת חפיפה לפאנית
async function assertNoClash(data, ignoreId) {
  if (!data.wigmakerId || !data.startsAt) return;
  const end = new Date(+data.startsAt + (data.durationMin ?? 30) * 60000);
  const sameDay = await prisma.appointment.findMany({
    where: {
      wigmakerId: data.wigmakerId, status: { not: 'CANCELLED' }, id: ignoreId ? { not: ignoreId } : undefined,
      startsAt: { gte: new Date(+data.startsAt - 8 * 3600000), lt: end },
    },
  });
  const clash = sameDay.find((a) => +a.startsAt + a.durationMin * 60000 > +data.startsAt);
  if (clash) throw bad('לפאנית כבר יש תור בשעה זו');
}

r.post('/appointments', allow(...STAFF), async (req, res) => {
  const b = req.body ?? {};
  required(b, { customerId: 'לקוחה', service: 'סוג טיפול', startsAt: 'מועד' });
  const data = await validate(b);
  await assertNoClash(data);
  const a = await prisma.appointment.create({ data, include: { customer: true, wigmaker: true } });
  res.status(201).json(out(a, req.user));
});

r.patch('/appointments/:id', allow(...STAFF), async (req, res) => {
  const id = idOf(req);
  const existing = await prisma.appointment.findUnique({ where: { id } });
  if (!existing) throw notFound('התור לא נמצא');
  const data = await validate(req.body ?? {}, true);
  if (data.startsAt || data.wigmakerId || data.durationMin) {
    await assertNoClash({ ...existing, ...data }, id);
  }
  const a = await prisma.appointment.update({ where: { id }, data, include: { customer: true, wigmaker: true } });
  res.json(out(a, req.user));
});

r.delete('/appointments/:id', allow(...STAFF), async (req, res) => {
  const id = idOf(req);
  const existing = await prisma.appointment.findUnique({ where: { id } });
  if (!existing) throw notFound('התור לא נמצא');
  await prisma.appointment.delete({ where: { id } });
  res.status(204).end();
});

export default r;
