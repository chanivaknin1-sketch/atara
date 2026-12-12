import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../db.js';
import { requireAuth, allow, signToken, publicUser } from '../auth.js';
import { ROLES, OPEN_STATUSES } from '../constants.js';
import { bad, notFound, required, str } from '../http.js';
import { idOf } from '../http.js';
import { startOfDay } from '../logic.js';

const r = Router();

// ---------- כניסה ----------
r.post('/auth/login', async (req, res) => {
  const { username, password } = req.body ?? {};
  if (!username || !password) throw bad('יש להזין שם משתמש וסיסמה');
  const user = await prisma.user.findUnique({ where: { username: String(username).trim() } });
  const ok = user && user.active && (await bcrypt.compare(String(password), user.passwordHash));
  if (!ok) return res.status(401).json({ error: 'שם משתמש או סיסמה שגויים' });
  res.json({ token: signToken(user), user: publicUser(user) });
});

r.get('/auth/me', requireAuth, (req, res) => res.json(publicUser(req.user)));

// ---------- צוות ----------
// מנהלת: כל המשתמשות. מזכירה: רק הפאניות (לשיוך פאות ותורים) עם העומס שלהן.
r.get('/users', requireAuth, allow(ROLES.MANAGER, ROLES.SECRETARY), async (req, res) => {
  const where = req.user.role === ROLES.MANAGER ? {} : { role: ROLES.WIGMAKER, active: true };
  const today = startOfDay();
  const tomorrow = new Date(today.getTime() + 86400000);
  const users = await prisma.user.findMany({
    where,
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: {
          tickets: { where: { status: { in: OPEN_STATUSES } } },
          appointments: { where: { startsAt: { gte: today, lt: tomorrow }, status: { not: 'CANCELLED' } } },
        },
      },
    },
  });
  res.json(users.map((u) => ({
    ...publicUser(u), openTickets: u._count.tickets, appointmentsToday: u._count.appointments,
  })));
});

r.post('/users', requireAuth, allow(ROLES.MANAGER), async (req, res) => {
  const b = req.body ?? {};
  required(b, { username: 'שם משתמש', password: 'סיסמה', name: 'שם', role: 'תפקיד' });
  if (!Object.values(ROLES).includes(b.role)) throw bad('תפקיד לא תקין');
  if (String(b.password).length < 6) throw bad('הסיסמה צריכה להכיל לפחות 6 תווים');
  const exists = await prisma.user.findUnique({ where: { username: b.username.trim() } });
  if (exists) throw bad('שם המשתמש כבר קיים');
  const u = await prisma.user.create({
    data: {
      username: b.username.trim(), name: b.name.trim(), role: b.role, phone: str(b.phone),
      passwordHash: await bcrypt.hash(String(b.password), 10),
    },
  });
  res.status(201).json(publicUser(u));
});

r.patch('/users/:id', requireAuth, allow(ROLES.MANAGER), async (req, res) => {
  const id = idOf(req);
  const b = req.body ?? {};
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u) throw notFound('המשתמשת לא נמצאה');
  if (id === req.user.id && (b.active === false || (b.role && b.role !== ROLES.MANAGER))) {
    throw bad('לא ניתן להשבית או להוריד הרשאות לעצמך');
  }
  const data = {};
  if (b.name !== undefined) data.name = String(b.name).trim();
  if (b.phone !== undefined) data.phone = str(b.phone);
  if (b.role !== undefined) {
    if (!Object.values(ROLES).includes(b.role)) throw bad('תפקיד לא תקין');
    data.role = b.role;
  }
  if (b.active !== undefined) data.active = Boolean(b.active);
  if (b.onVacation !== undefined) {
    data.onVacation = Boolean(b.onVacation);
    data.vacationSince = b.onVacation ? (u.vacationSince ?? new Date()) : null;
  }
  if (b.password) {
    if (String(b.password).length < 6) throw bad('הסיסמה צריכה להכיל לפחות 6 תווים');
    data.passwordHash = await bcrypt.hash(String(b.password), 10);
  }
  res.json(publicUser(await prisma.user.update({ where: { id }, data })));
});

export default r;
