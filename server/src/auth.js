import jwt from 'jsonwebtoken';
import { prisma } from './db.js';

const SECRET = process.env.JWT_SECRET;
if (!SECRET) throw new Error('JWT_SECRET חסר בקובץ .env');

export const signToken = (user) => jwt.sign({ id: user.id, role: user.role }, SECRET, { expiresIn: '12h' });

export const publicUser = (u) => ({
  id: u.id, username: u.username, name: u.name, phone: u.phone, role: u.role,
  active: u.active, onVacation: u.onVacation, vacationSince: u.vacationSince,
});

// מוודא שהמשתמשת מחוברת ופעילה; מצמיד את req.user
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'נדרשת כניסה למערכת' });
  try {
    const { id } = jwt.verify(token, SECRET);
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user || !user.active) return res.status(401).json({ error: 'המשתמשת אינה פעילה' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'פג תוקף הכניסה, יש להתחבר מחדש' });
  }
}

// הרשאה לפי תפקיד
export const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'אין הרשאה לפעולה זו' });
