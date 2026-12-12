import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

import users from './routes/users.js';
import customers from './routes/customers.js';
import tickets from './routes/tickets.js';
import appointments from './routes/appointments.js';
import inventory from './routes/inventory.js';
import payments from './routes/payments.js';
import dashboard from './routes/dashboard.js';
import { SERVICES, PAYMENT_METHODS } from './constants.js';

const app = express();
app.use(cors({ origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/] }));
app.use(express.json({ limit: '200kb' }));

const api = express.Router();
api.get('/health', (req, res) => res.json({ ok: true }));
api.get('/meta', (req, res) => res.json({ services: SERVICES, paymentMethods: PAYMENT_METHODS }));
for (const router of [users, customers, tickets, appointments, inventory, payments, dashboard]) api.use(router);
api.use((req, res) => res.status(404).json({ error: 'נתיב לא קיים' }));
app.use('/api', api);

// בהרצת production: השרת מגיש גם את הממשק הבנוי
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// טיפול בשגיאות
app.use((err, req, res, next) => {
  const status = err.status ?? (err.type === 'entity.parse.failed' ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'שגיאה בשרת, נסי שוב' : err.message });
});

// API_PORT ולא PORT: כלים רבים מגדירים PORT לממשק, וזה היה מתנגש
const port = Number(process.env.API_PORT) || 4000;
app.listen(port, () => console.log(`ATARA server: http://localhost:${port}`));
