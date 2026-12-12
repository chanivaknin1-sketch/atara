// חיבור לשרת. הטוקן נשמר בדפדפן; בתוקף 12 שעות.
const KEY = 'atara.token';

export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && path !== '/auth/login') {
    setToken(null);
    window.dispatchEvent(new Event('atara:logout'));
  }
  if (res.status === 204) return null;
  let data = null;
  try { data = await res.json(); } catch { /* תגובה ריקה */ }
  if (!res.ok) throw new Error(data?.error || 'אין חיבור לשרת. ממתינים שהחיבור יחזור ומנסים שוב.');
  return data;
}

export const qs = (o) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};
