export const ROLE_LABELS = { MANAGER: 'מנהלת', SECRETARY: 'מזכירה', WIGMAKER: 'פאנית' };

export const SERVICE_LABELS = {
  WASH: 'חפיפה וסירוק', REPAIR: 'תיקון', ADJUST: 'התאמה', CUSTOM_ORDER: 'הזמנה מספק',
};

export const TICKET_STATUS = {
  RECEIVED: { label: 'התקבלה', tone: 'info' },
  IN_PROGRESS: { label: 'בטיפול', tone: 'info' },
  READY: { label: 'מוכנה', tone: 'pink' },
  DELIVERED: { label: 'נמסרה', tone: 'ok' },
  DAMAGED: { label: 'נפגעה', tone: 'bad' },
};

export const APPT_STATUS = {
  SCHEDULED: { label: 'נקבע', tone: 'plain' },
  ARRIVED: { label: 'הגיעה', tone: 'ok' },
  DONE: { label: 'הסתיים', tone: 'info' },
  CANCELLED: { label: 'בוטל', tone: 'bad' },
};

export const PAYMENT_METHODS = { CASH: 'מזומן', CREDIT: 'אשראי', TRANSFER: 'העברה', BIT: 'ביט', CHECK: 'צ׳ק' };
export const PAYMENT_KINDS = { FULL: 'תשלום מלא', DEPOSIT: 'מקדמה', INSTALLMENT: 'תשלום', BALANCE: 'יתרה' };

const nf = new Intl.NumberFormat('he-IL', { maximumFractionDigits: 0 });
export const money = (n) => `₪${nf.format(Math.round(n ?? 0))}`;
export const moneyK = (n) => (n >= 1000 ? `₪${(n / 1000).toFixed(1)}K` : money(n));

export const time = (d) => new Date(d).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
export const date = (d) => (d ? new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' }) : '—');
export const shortDate = (d) => new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
export const longDate = (d = new Date()) =>
  new Date(d).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const monthShort = (d) => new Date(d).toLocaleDateString('he-IL', { month: 'short' });

export const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : h < 20 ? 'ערב טוב' : 'לילה טוב';
};

// תאריך מקומי בפורמט של שדה input
export const toInputDate = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000);
export const initial = (name = '') => name.trim().charAt(0);
