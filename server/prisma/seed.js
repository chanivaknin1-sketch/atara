// נתוני דוגמה לפיתוח ולהצגה. כל המשתמשות מקבלות את סיסמת הדוגמה שלמטה.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const DEMO_PASSWORD = 'atara123';

// מחולל אקראי קבוע, כדי שהנתונים יהיו זהים בכל איפוס
let seed = 42;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pickOne = (arr) => arr[Math.floor(rnd() * arr.length)];
const DAY = 86400000;
const now = new Date();
const daysAgo = (n, h = 10, m = 0) => { const d = new Date(+now - n * DAY); d.setHours(h, m, 0, 0); return d; };
const todayAt = (h, m = 0, offsetDays = 0) => { const d = new Date(+now + offsetDays * DAY); d.setHours(h, m, 0, 0); return d; };

async function main() {
  // לא דורסים נתונים קיימים: נתוני דוגמה נטענים רק למסד ריק
  if (await prisma.user.count()) {
    console.log('במסד כבר יש נתונים – נתוני הדוגמה לא נטענו.');
    return;
  }
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // ---------- צוות ----------
  const mk = (username, name, role, extra = {}) =>
    prisma.user.create({ data: { username, name, role, passwordHash: hash, ...extra } });
  await mk('manager', 'עטרה', 'MANAGER', { phone: '050-0000001' });
  await mk('secretary1', 'נחמה', 'SECRETARY', { phone: '050-0000002' });
  await mk('secretary2', 'שולמית', 'SECRETARY', { phone: '050-0000003' });
  const wm = {};
  for (const [u, n] of [['rachel', 'רחל'], ['miriam', 'מרים'], ['chana', 'חנה'], ['leah', 'לאה'],
    ['sarah', 'שרה'], ['esther', 'אסתר'], ['rivka', 'רבקה'], ['dvora', 'דבורה']]) {
    wm[n] = await mk(u, n, 'WIGMAKER', n === 'דבורה' ? { onVacation: true, vacationSince: daysAgo(4) } : {});
  }
  const makers = Object.values(wm).filter((w) => !w.onVacation);

  // ---------- לקוחות ----------
  const names = [
    'יהודית כהן', 'טובה פרידמן', 'מלכה קליין', 'פנינה גולד', 'ברכה שטרן', 'בלומה אדלר', 'גיטי ברגר',
    'אילנה רוזן', 'רינה הורוביץ', 'צביה לנדאו', 'חיה לוי', 'נעמי אורן', 'אהובה שפירא', 'שרה וייס',
    'דינה גרינברג', 'הדסה פישר', 'אסתר מזרחי', 'רבקה ביטון', 'לאה שוורץ', 'מרים אברהם',
    'יוכבד רבינוביץ', 'שושנה כץ', 'פייגי ליברמן', 'חנה דויטש', 'אסנת פרץ', 'זיסל הלפרין',
  ];
  // לקוחות קבועות שעבר אצלן זמן הטיפול – יופיעו ברשימת "לזמן"
  const recallDue = [['צירל וולף', 30, 34], ['מינדי גרוס', 42, 40], ['שפרה בלוי', 30, 29], ['נחמה פרלמן', 45, 52]];
  names.push(...recallDue.map(([n]) => n));
  const cities = ['בני ברק', 'ירושלים', 'בית שמש', 'אלעד', 'מודיעין עילית'];
  const customers = [];
  for (let i = 0; i < names.length; i++) {
    customers.push(await prisma.customer.create({
      data: {
        name: names[i],
        phone: `05${pickOne([0, 2, 3, 4, 8])}-${String(1000000 + Math.floor(rnd() * 8999999)).slice(0, 7)}`,
        address: `${pickOne(['רבי עקיבא', 'חזון איש', 'הרב קוק', 'ירמיהו', 'השומר'])} ${1 + Math.floor(rnd() * 80)}, ${pickOne(cities)}`,
        headSize: pickOne(['S', 'M', 'M', 'L', 'M/L']),
        preferences: pickOne(['שיער אירופאי, גוון חום טבעי', 'אוהבת נפח בשורשים', 'פוני צד', 'ללא צבע', 'אורך כתפיים', null]),
        recallDays: recallDue.find(([n]) => n === names[i])?.[1] ?? (i % 3 === 0 ? pickOne([30, 30, 42, 45]) : null),
        createdAt: daysAgo(200 + i * 3),
      },
    }));
  }
  const byName = Object.fromEntries(customers.map((c) => [c.name, c]));

  // ---------- ספקים ומלאי ----------
  const sup = {
    a: await prisma.supplier.create({ data: { name: 'שיער אירופאי בע"מ', contact: 'יעקב', phone: '03-5550101' } }),
    b: await prisma.supplier.create({ data: { name: 'פאות הצפון', contact: 'מנחם', phone: '04-5550202' } }),
    c: await prisma.supplier.create({ data: { name: 'מוצרי טיפוח לפאות', contact: 'דוד', phone: '02-5550303' } }),
  };
  const items = [];
  const wigModels = [
    ['קלאסית', 'חום כהה', '40 ס״מ', 'אירופאי', 'M', 6800, 3, 'a'],
    ['קלאסית', 'חום בהיר', '45 ס״מ', 'אירופאי', 'S', 7200, 2, 'a'],
    ['גלית', 'שחור', '35 ס״מ', 'אירופאי', 'M', 6200, 5, 'a'],
    ['שירן', 'דבש', '50 ס״מ', 'וירג׳ין', 'L', 9400, 1, 'b'],
    ['ענבל', 'ערמוני', '40 ס״מ', 'סינטטי משולב', 'M', 3200, 4, 'b'],
    ['טליה', 'חום עם גוונים', '55 ס״מ', 'וירג׳ין', 'M', 10500, 2, 'b'],
    ['רוני', 'בלונד כהה', '30 ס״מ', 'אירופאי', 'S', 5900, 3, 'a'],
  ];
  for (const [name, color, length, hairType, size, price, quantity, s] of wigModels) {
    items.push(await prisma.inventoryItem.create({
      data: { kind: 'WIG', name: `פאה ${name}`, color, length, hairType, size, price, quantity, supplierId: sup[s].id },
    }));
  }
  for (const [name, price, quantity] of [
    ['שמפו לפאות', 69, 2], ['מרכך לפאות', 69, 8], ['ראש בובה', 120, 1], ['מברשת לפאה', 45, 12],
    ['ספריי ברק', 55, 6], ['רשת לפאה', 15, 30], ['קופסת אחסון', 90, 3],
  ]) {
    items.push(await prisma.inventoryItem.create({ data: { kind: 'PRODUCT', name, price, quantity, supplierId: sup.c.id } }));
  }

  // ---------- פאות בטיפול ----------
  const services = { WASH: [150, 2], REPAIR: [450, 7], ADJUST: [600, 7], CUSTOM_ORDER: [9000, 28] };
  let number = 1001;
  const ticket = async (cName, service, status, ageDays, maker, paidRatio = 0, extra = {}) => {
    const [price, days] = services[service];
    const receivedAt = daysAgo(ageDays, 9 + Math.floor(rnd() * 8));
    const t = await prisma.wigTicket.create({
      data: {
        number: number++, customerId: byName[cName].id, service, status, wigmakerId: maker?.id ?? null,
        price, receivedAt, dueAt: new Date(+receivedAt + days * DAY),
        readyAt: ['READY', 'DELIVERED'].includes(status) ? new Date(+receivedAt + Math.min(days, ageDays) * DAY * 0.8) : null,
        deliveredAt: status === 'DELIVERED' ? new Date(+receivedAt + Math.min(days, ageDays) * DAY) : null,
        description: extra.description ?? null,
      },
    });
    if (paidRatio > 0) {
      await prisma.payment.create({
        data: {
          customerId: t.customerId, ticketId: t.id, amount: Math.round(price * paidRatio),
          method: pickOne(['CASH', 'CREDIT', 'BIT', 'CREDIT', 'TRANSFER']),
          kind: paidRatio < 1 ? 'DEPOSIT' : 'FULL', createdAt: t.deliveredAt ?? receivedAt,
        },
      });
    }
    return t;
  };

  // היסטוריה – פאות שנמסרו בחצי השנה האחרונה (בשביל גרף ההכנסות)
  const regulars = names.filter((n) => !recallDue.some(([r]) => r === n));
  for (let i = 0; i < 160; i++) {
    const age = 1 + Math.floor(rnd() * 175);
    await ticket(pickOne(regulars), pickOne(['WASH', 'WASH', 'WASH', 'REPAIR', 'ADJUST', 'ADJUST']), 'DELIVERED', age, pickOne(makers), 1);
  }
  for (const [n, , lastVisitDaysAgo] of recallDue) {
    await ticket(n, 'WASH', 'DELIVERED', lastVisitDaysAgo + 2, pickOne(makers), 1);
  }
  // פאות פתוחות
  await ticket('אילנה רוזן', 'REPAIR', 'IN_PROGRESS', 9, wm['רחל'], 0, { description: 'תפר קרוע בעורף' });
  await ticket('רינה הורוביץ', 'WASH', 'IN_PROGRESS', 1, wm['רחל']);
  await ticket('אהובה שפירא', 'ADJUST', 'RECEIVED', 2, wm['רחל'], 0, { description: 'קיצור ודילול' });
  await ticket('צביה לנדאו', 'WASH', 'IN_PROGRESS', 1, wm['רחל']);
  await ticket('מלכה קליין', 'REPAIR', 'READY', 4, wm['רחל']);
  await ticket('טובה פרידמן', 'REPAIR', 'IN_PROGRESS', 3, wm['חנה']);
  await ticket('שרה וייס', 'WASH', 'RECEIVED', 0, wm['חנה']);
  await ticket('דינה גרינברג', 'ADJUST', 'IN_PROGRESS', 8, wm['חנה'], 0.5, { description: 'צביעת גוונים' });
  await ticket('הדסה פישר', 'WASH', 'READY', 2, wm['מרים'], 1);
  await ticket('אסתר מזרחי', 'WASH', 'IN_PROGRESS', 1, wm['מרים']);
  await ticket('רבקה ביטון', 'ADJUST', 'IN_PROGRESS', 4, wm['מרים']);
  await ticket('לאה שוורץ', 'WASH', 'RECEIVED', 0, wm['מרים']);
  await ticket('פנינה גולד', 'WASH', 'READY', 2, wm['לאה']);
  await ticket('מרים אברהם', 'REPAIR', 'IN_PROGRESS', 5, wm['לאה']);
  await ticket('יוכבד רבינוביץ', 'WASH', 'IN_PROGRESS', 1, wm['לאה']);
  await ticket('ברכה שטרן', 'ADJUST', 'RECEIVED', 1, wm['שרה'], 0, { description: 'קיצור ודילול' });
  await ticket('שושנה כץ', 'WASH', 'READY', 1, wm['שרה'], 1);
  await ticket('פייגי ליברמן', 'REPAIR', 'IN_PROGRESS', 6, wm['שרה']);
  await ticket('חנה דויטש', 'WASH', 'IN_PROGRESS', 1, wm['אסתר']);
  await ticket('אסנת פרץ', 'ADJUST', 'READY', 5, wm['אסתר'], 0.3);
  await ticket('זיסל הלפרין', 'WASH', 'RECEIVED', 0, wm['רבקה']);
  await ticket('חיה לוי', 'REPAIR', 'DAMAGED', 3, wm['רבקה'], 0, { description: 'נמצא קרע ברשת הבסיס' });
  await ticket('נעמי אורן', 'REPAIR', 'IN_PROGRESS', 5, wm['דבורה']); // ממתינה לפאנית בחופש
  await ticket('גיטי ברגר', 'CUSTOM_ORDER', 'IN_PROGRESS', 12, null, 0.3, { description: 'פאה בהתאמה אישית, חום טבעי 45 ס״מ' });
  await ticket('יהודית כהן', 'WASH', 'RECEIVED', 0, null);

  // ---------- מכירות ----------
  const sale = async (cName, itemIdx, payments, completed, age) => {
    const item = items[itemIdx];
    const s = await prisma.sale.create({
      data: {
        customerId: byName[cName].id, itemId: item.id, price: item.price, createdAt: daysAgo(age),
        status: completed ? 'COMPLETED' : 'OPEN', completedAt: completed ? daysAgo(Math.max(0, age - 10)) : null,
      },
    });
    for (const p of payments) {
      await prisma.payment.create({ data: { customerId: s.customerId, saleId: s.id, createdAt: daysAgo(p.age), ...p.data } });
    }
  };
  await sale('בלומה אדלר', 0, [{ age: 6, data: { amount: 3000, method: 'CREDIT', kind: 'DEPOSIT' } }], false, 6);
  await sale('גיטי ברגר', 2, [
    { age: 60, data: { amount: 1250, method: 'CHECK', kind: 'INSTALLMENT', installmentNo: 1, installmentsTotal: 4 } },
    { age: 30, data: { amount: 1250, method: 'CHECK', kind: 'INSTALLMENT', installmentNo: 2, installmentsTotal: 4 } },
  ], true, 60);
  await sale('הדסה פישר', 5, [{ age: 95, data: { amount: 10500, method: 'TRANSFER', kind: 'FULL' } }], true, 100);
  await sale('לאה שוורץ', 3, [{ age: 40, data: { amount: 9400, method: 'CREDIT', kind: 'FULL' } }], true, 45);
  await sale('שושנה כץ', 1, [{ age: 140, data: { amount: 7200, method: 'CREDIT', kind: 'FULL' } }], true, 150);
  // מכירות פאות לאורך חצי השנה
  for (let i = 0; i < 18; i++) {
    const idx = Math.floor(rnd() * 7);
    const age = 3 + Math.floor(rnd() * 170);
    await sale(pickOne(regulars), idx, [{ age, data: { amount: items[idx].price, method: pickOne(['CREDIT', 'TRANSFER', 'CHECK']), kind: 'FULL' } }], true, age);
  }
  for (let i = 0; i < 25; i++) {
    const idx = 7 + Math.floor(rnd() * 7);
    const age = Math.floor(rnd() * 160);
    await sale(pickOne(names), idx, [{ age, data: { amount: items[idx].price, method: pickOne(['CASH', 'BIT', 'CREDIT']), kind: 'FULL' } }], true, age);
  }
  // הכנסות היום
  for (let i = 0; i < 4; i++) {
    const idx = 7 + Math.floor(rnd() * 7);
    await sale(pickOne(names), idx, [{ age: 0, data: { amount: items[idx].price, method: pickOne(['CASH', 'BIT']), kind: 'FULL' } }], true, 0);
  }

  // ---------- תורים ----------
  const appt = (cName, maker, service, h, m, dur = 30, offset = 0, status = 'SCHEDULED') =>
    prisma.appointment.create({
      data: { customerId: byName[cName].id, wigmakerId: maker?.id ?? null, service, startsAt: todayAt(h, m, offset), durationMin: dur, status },
    });
  await appt('חיה לוי', wm['רחל'], 'חפיפה וסירוק', 9, 30, 30, 0, 'ARRIVED');
  await appt('יהודית כהן', wm['מרים'], 'התאמת פאה', 10, 15, 60);
  await appt('טובה פרידמן', wm['חנה'], 'תיקון', 11, 0, 30);
  await appt('מלכה קליין', wm['אסתר'], 'חפיפה וסירוק', 11, 30, 30);
  await appt('פנינה גולד', wm['לאה'], 'איסוף פאה', 12, 30, 15);
  await appt('רינה הורוביץ', wm['רחל'], 'איסוף פאה', 13, 0, 15);
  await appt('ברכה שטרן', wm['שרה'], 'קיצור ודילול', 14, 0, 45);
  await appt('נעמי אורן', wm['רחל'], 'התאמה', 15, 30, 60);
  await appt('בלומה אדלר', wm['מרים'], 'התאמת פאה חדשה', 16, 0, 60);
  await appt('שושנה כץ', null, 'איסוף פאה', 17, 0, 15);
  await appt('הדסה פישר', wm['מרים'], 'איסוף פאה', 10, 0, 15, 1);
  await appt('אסנת פרץ', wm['אסתר'], 'איסוף פאה', 11, 0, 15, 1);
  await appt('דינה גרינברג', wm['חנה'], 'בדיקת צבע', 12, 0, 30, 1);
  await appt('זיסל הלפרין', wm['רבקה'], 'חפיפה וסירוק', 9, 0, 30, 2);

  console.log(`נתוני דוגמה נטענו. סיסמה לכל המשתמשות: ${DEMO_PASSWORD}`);
}

main().finally(() => prisma.$disconnect());
