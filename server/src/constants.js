// ערכים קבועים במערכת וחוקי העסק מתוך האפיון

export const ROLES = { MANAGER: 'MANAGER', SECRETARY: 'SECRETARY', WIGMAKER: 'WIGMAKER' };
export const STAFF = [ROLES.MANAGER, ROLES.SECRETARY]; // מנהלת + מזכירות

export const SERVICES = {
  WASH: { label: 'חפיפה וסירוק', days: 2 },
  REPAIR: { label: 'תיקון', days: 7 },
  ADJUST: { label: 'התאמה', days: 7 },
  CUSTOM_ORDER: { label: 'הזמנה מספק', days: 28 },
};

export const TICKET_STATUSES = ['RECEIVED', 'IN_PROGRESS', 'READY', 'DELIVERED', 'DAMAGED'];
export const WIGMAKER_STATUSES = ['RECEIVED', 'IN_PROGRESS', 'READY', 'DAMAGED']; // מה שפאנית רשאית לעדכן
export const OPEN_STATUSES = ['RECEIVED', 'IN_PROGRESS'];

export const APPOINTMENT_STATUSES = ['SCHEDULED', 'ARRIVED', 'DONE', 'CANCELLED'];
export const PAYMENT_METHODS = ['CASH', 'CREDIT', 'TRANSFER', 'BIT', 'CHECK'];
export const PAYMENT_KINDS = ['FULL', 'DEPOSIT', 'INSTALLMENT', 'BALANCE'];

// החלטות על מקרי קצה (SPEC.md)
export const DELAY_DAYS = 7; // פאה נחשבת מתעכבת אחרי שבוע מיום הקליטה
export const LOW_STOCK = 3; // התראת מלאי נמוך כשנשארות 3 יחידות
export const VACATION_REASSIGN_DAYS = 3; // פאנית בחופש מעל 3 ימים – להעביר פאות
export const FIRST_TICKET_NUMBER = 1001;

export const DAY = 24 * 60 * 60 * 1000;
export const addDays = (d, n) => new Date(new Date(d).getTime() + n * DAY);
export const daysBetween = (a, b) => Math.floor((new Date(b) - new Date(a)) / DAY);
