export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const bad = (msg) => new HttpError(400, msg);
export const notFound = (msg = 'לא נמצא') => new HttpError(404, msg);
export const forbidden = (msg = 'אין הרשאה לפעולה זו') => new HttpError(403, msg);

// מזהה מהנתיב (/:id) – מספר שלם או 404
export const idOf = (req) => {
  const n = Number(req.params.id);
  if (!Number.isInteger(n) || n <= 0) throw notFound();
  return n;
};

export const toInt =(v) => (v === undefined || v === null || v === '' ? null : Number.parseInt(v, 10));
export const toNum = (v) => (v === undefined || v === null || v === '' ? null : Number(v));
export const str = (v) => (typeof v === 'string' ? v.trim() || null : v ?? null);

export function required(body, fields) {
  for (const [key, label] of Object.entries(fields)) {
    if (body[key] === undefined || body[key] === null || String(body[key]).trim() === '') {
      throw bad(`חסר שדה: ${label}`);
    }
  }
}

// בחירת שדות מותרים בלבד מגוף הבקשה
export const pick = (obj, keys) =>
  Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));
