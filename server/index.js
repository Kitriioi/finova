import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { db, dbPath } from './db.js';
import {
  SESSION_COOKIE,
  generateId,
  hashPassword,
  verifyPassword,
  createSession,
  deleteSession,
  getUserFromRequest,
  requireAuth
} from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');

const CATEGORIES = ['fixed', 'bills', 'other', 'income', 'savings'];
const DEFAULT_FX = { PLN: 1, EUR: 4.30, USD: 4.00, CHF: 4.55 };

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '5mb' }));

function setSessionCookie(res, token) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`
  );
}

function clearSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`
  );
}

function getPeriodKey(year, month) {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

function getUserFxRates(userId) {
  const row = db.prepare('SELECT eur, usd, chf FROM fx_rates WHERE user_id = ?').get(userId);
  if (!row) {
    db.prepare('INSERT OR IGNORE INTO fx_rates (user_id, eur, usd, chf) VALUES (?, ?, ?, ?)').run(
      userId,
      DEFAULT_FX.EUR,
      DEFAULT_FX.USD,
      DEFAULT_FX.CHF
    );
    return { ...DEFAULT_FX };
  }
  return { PLN: 1, EUR: row.eur, USD: row.usd, CHF: row.chf };
}

function convertToPLN(amount, currency, rates) {
  const rate = Number(rates[currency]) || 1;
  return Math.round(Number(amount) * rate * 100) / 100;
}

function upsertTemplate(userId, category, name, amount) {
  db.prepare(
    `INSERT INTO templates (user_id, category, name, amount, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, category, name)
     DO UPDATE SET amount = excluded.amount, updated_at = excluded.updated_at`
  ).run(userId, category, name.trim(), Math.round(Number(amount) * 100) / 100, new Date().toISOString());
}

function recordNetWorthSnapshot(userId, year, month) {
  const periodKey = getPeriodKey(year, month);
  const assetsRow = db
    .prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM networth_items WHERE user_id = ? AND type = 'assets'")
    .get(userId);
  const liabRow = db
    .prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM networth_items WHERE user_id = ? AND type = 'liabilities'")
    .get(userId);

  const assets = Number(assetsRow?.total) || 0;
  const liabilities = Number(liabRow?.total) || 0;
  const net = assets - liabilities;

  db.prepare(
    `INSERT INTO networth_history (user_id, period_key, assets, liabilities, net)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, period_key)
     DO UPDATE SET assets = excluded.assets, liabilities = excluded.liabilities, net = excluded.net`
  ).run(userId, periodKey, assets, liabilities, net);
}

function buildUserState(userId) {
  const entryRows = db
    .prepare(
      `SELECT id, year, month, category, name, amount, original_amount, currency, recurring, paid
       FROM entries
       WHERE user_id = ?
       ORDER BY created_at DESC`
    )
    .all(userId);

  const data = {};
  for (const row of entryRows) {
    const key = getPeriodKey(row.year, row.month);
    if (!data[key]) {
      data[key] = { fixed: [], bills: [], other: [], income: [], savings: [] };
    }
    if (data[key][row.category]) {
      data[key][row.category].push({
        id: row.id,
        name: row.name,
        amount: row.amount,
        originalAmount: row.original_amount,
        currency: row.currency,
        recurring: Boolean(row.recurring),
        paid: Boolean(row.paid)
      });
    }
  }

  const templateRows = db
    .prepare(
      `SELECT category, name, amount
       FROM templates
       WHERE user_id = ?
       ORDER BY updated_at DESC`
    )
    .all(userId);

  const templates = { fixed: [], bills: [], other: [], income: [], savings: [] };
  for (const row of templateRows) {
    if (templates[row.category] && templates[row.category].length < 50) {
      templates[row.category].push({ name: row.name, amount: row.amount });
    }
  }

  const fxRates = getUserFxRates(userId);

  const nwItems = db
    .prepare(
      `SELECT id, type, name, amount, original_amount, currency
       FROM networth_items
       WHERE user_id = ?
       ORDER BY created_at DESC`
    )
    .all(userId);

  const assets = [];
  const liabilities = [];
  for (const item of nwItems) {
    const formatted = {
      id: item.id,
      name: item.name,
      amount: item.amount,
      originalAmount: item.original_amount,
      currency: item.currency
    };
    if (item.type === 'assets') assets.push(formatted);
    else liabilities.push(formatted);
  }

  const historyRows = db
    .prepare('SELECT period_key, assets, liabilities, net FROM networth_history WHERE user_id = ? ORDER BY period_key ASC')
    .all(userId);

  const history = {};
  for (const h of historyRows) {
    history[h.period_key] = { assets: h.assets, liabilities: h.liabilities, net: h.net };
  }

  return {
    data,
    templates,
    fxRates,
    netWorth: { assets, liabilities, history }
  };
}

// =========================================
// AUTH ENDPOINTS
// =========================================
app.post('/api/auth/register', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const name = String(req.body?.name || '').trim().slice(0, 40);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Podaj poprawny adres e-mail.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Hasło musi mieć co najmniej 6 znaków.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'Konto z tym adresem e-mail już istnieje. Zaloguj się.' });
  }

  const userId = generateId('usr');
  const passwordHash = hashPassword(password);
  const nowIso = new Date().toISOString();

  db.prepare('INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)').run(
    userId,
    email,
    name,
    passwordHash,
    nowIso
  );
  db.prepare('INSERT INTO fx_rates (user_id, eur, usd, chf) VALUES (?, ?, ?, ?)').run(
    userId,
    DEFAULT_FX.EUR,
    DEFAULT_FX.USD,
    DEFAULT_FX.CHF
  );

  const token = createSession(userId);
  setSessionCookie(res, token);
  return res.status(201).json({
    user: { id: userId, email, name },
    state: buildUserState(userId)
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Wpisz adres e-mail oraz hasło.' });
  }

  const user = db.prepare('SELECT id, email, name, password_hash FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Nieprawidłowy adres e-mail lub hasło.' });
  }

  const token = createSession(user.id);
  setSessionCookie(res, token);
  return res.json({
    user: { id: user.id, email: user.email, name: user.name },
    state: buildUserState(user.id)
  });
});

app.post('/api/auth/logout', (req, res) => {
  const user = getUserFromRequest(req);
  if (user?.token) deleteSession(user.token);
  clearSessionCookie(res);
  return res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Brak aktywnej sesji.' });
  return res.json({
    user: { id: user.id, email: user.email, name: user.name },
    state: buildUserState(user.id)
  });
});

// =========================================
// STATE & ENTRIES ENDPOINTS
// =========================================
app.get('/api/state', requireAuth, (req, res) => {
  return res.json(buildUserState(req.user.id));
});

app.post('/api/entries', requireAuth, (req, res) => {
  const { year, month, category, name, originalAmount, currency = 'PLN', recurring = false } = req.body || {};
  const y = Number(year);
  const m = Number(month);
  const cleanName = String(name || '').trim().slice(0, 60);
  const orig = Number(originalAmount);

  if (!CATEGORIES.includes(category) || !cleanName || Number.isNaN(orig) || orig <= 0 || Number.isNaN(y) || m < 0 || m > 11) {
    return res.status(400).json({ error: 'Nieprawidłowe dane wpisu.' });
  }

  const rates = getUserFxRates(req.user.id);
  const curr = rates[currency] ? currency : 'PLN';
  const plnAmount = convertToPLN(orig, curr, rates);
  const nowIso = new Date().toISOString();

  const insertStmt = db.prepare(
    `INSERT INTO entries (id, user_id, year, month, category, name, amount, original_amount, currency, recurring, paid, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  );
  const dupCheckStmt = db.prepare(
    `SELECT id FROM entries WHERE user_id = ? AND year = ? AND month = ? AND category = ? AND LOWER(name) = LOWER(?) AND amount = ?`
  );

  db.exec('BEGIN');
  try {
    insertStmt.run(generateId('ent'), req.user.id, y, m, category, cleanName, plnAmount, orig, curr, recurring ? 1 : 0, nowIso);

    if (recurring) {
      for (let fm = m + 1; fm < 12; fm++) {
        const exists = dupCheckStmt.get(req.user.id, y, fm, category, cleanName, plnAmount);
        if (!exists) {
          insertStmt.run(generateId('ent'), req.user.id, y, fm, category, cleanName, plnAmount, orig, curr, 1, nowIso);
        }
      }
    }

    upsertTemplate(req.user.id, category, cleanName, plnAmount);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return res.status(201).json(buildUserState(req.user.id));
});

app.put('/api/entries/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM entries WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Wpis nie istnieje.' });

  const newName = req.body.name !== undefined ? String(req.body.name).trim().slice(0, 60) : existing.name;
  const newPaid = req.body.paid !== undefined ? (req.body.paid ? 1 : 0) : existing.paid;
  let newOrig = existing.original_amount;
  let newAmount = existing.amount;

  if (req.body.originalAmount !== undefined) {
    const parsedOrig = Number(req.body.originalAmount);
    if (Number.isNaN(parsedOrig) || parsedOrig <= 0) {
      return res.status(400).json({ error: 'Nieprawidłowa kwota.' });
    }
    const rates = getUserFxRates(req.user.id);
    newOrig = parsedOrig;
    newAmount = convertToPLN(parsedOrig, existing.currency || 'PLN', rates);
  }

  if (!newName) return res.status(400).json({ error: 'Nazwa jest wymagana.' });

  db.prepare(
    'UPDATE entries SET name = ?, amount = ?, original_amount = ?, paid = ? WHERE id = ? AND user_id = ?'
  ).run(newName, newAmount, newOrig, newPaid, id, req.user.id);

  if (req.body.name !== undefined || req.body.originalAmount !== undefined) {
    upsertTemplate(req.user.id, existing.category, newName, newAmount);
  }

  return res.json(buildUserState(req.user.id));
});

app.delete('/api/entries/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM entries WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  return res.json(buildUserState(req.user.id));
});

app.post('/api/entries/bulk', requireAuth, (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (items.length === 0) return res.status(400).json({ error: 'Brak pozycji do importu.' });

  const insertStmt = db.prepare(
    `INSERT INTO entries (id, user_id, year, month, category, name, amount, original_amount, currency, recurring, paid, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PLN', 0, ?, ?)`
  );
  const nowIso = new Date().toISOString();

  db.exec('BEGIN');
  try {
    for (const item of items) {
      const y = Number(item.year);
      const m = Number(item.month);
      const cat = item.category;
      const name = String(item.name || '').trim().slice(0, 60);
      const amt = Math.round(Math.abs(Number(item.amount)) * 100) / 100;
      if (!CATEGORIES.includes(cat) || !name || Number.isNaN(amt) || amt <= 0 || Number.isNaN(y) || m < 0 || m > 11) {
        continue;
      }
      const paid = cat === 'fixed' || cat === 'bills' ? 1 : 0;
      insertStmt.run(generateId('bnk'), req.user.id, y, m, cat, name, amt, amt, paid, nowIso);
      upsertTemplate(req.user.id, cat, name, amt);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return res.status(201).json(buildUserState(req.user.id));
});

// =========================================
// FX RATES ENDPOINT
// =========================================
app.put('/api/fx', requireAuth, (req, res) => {
  const eur = Number(req.body?.EUR);
  const usd = Number(req.body?.USD);
  const chf = Number(req.body?.CHF);

  if (!(eur > 0 && usd > 0 && chf > 0)) {
    return res.status(400).json({ error: 'Nieprawidłowe kursy walut.' });
  }

  const rates = { PLN: 1, EUR: eur, USD: usd, CHF: chf };

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO fx_rates (user_id, eur, usd, chf) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET eur = excluded.eur, usd = excluded.usd, chf = excluded.chf`
    ).run(req.user.id, eur, usd, chf);

    const foreignEntries = db
      .prepare("SELECT id, original_amount, currency FROM entries WHERE user_id = ? AND currency != 'PLN'")
      .all(req.user.id);
    const updEntry = db.prepare('UPDATE entries SET amount = ? WHERE id = ?');
    for (const row of foreignEntries) {
      updEntry.run(convertToPLN(row.original_amount, row.currency, rates), row.id);
    }

    const foreignNw = db
      .prepare("SELECT id, original_amount, currency FROM networth_items WHERE user_id = ? AND currency != 'PLN'")
      .all(req.user.id);
    const updNw = db.prepare('UPDATE networth_items SET amount = ? WHERE id = ?');
    for (const row of foreignNw) {
      updNw.run(convertToPLN(row.original_amount, row.currency, rates), row.id);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return res.json(buildUserState(req.user.id));
});

// =========================================
// NET WORTH ENDPOINTS
// =========================================
app.post('/api/networth/items', requireAuth, (req, res) => {
  const { type, name, originalAmount, currency = 'PLN', year, month } = req.body || {};
  const cleanName = String(name || '').trim().slice(0, 60);
  const orig = Number(originalAmount);

  if (!['assets', 'liabilities'].includes(type) || !cleanName || Number.isNaN(orig) || orig <= 0) {
    return res.status(400).json({ error: 'Nieprawidłowe dane pozycji.' });
  }

  const rates = getUserFxRates(req.user.id);
  const curr = rates[currency] ? currency : 'PLN';
  const plnAmount = convertToPLN(orig, curr, rates);

  db.prepare(
    `INSERT INTO networth_items (id, user_id, type, name, amount, original_amount, currency, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(generateId('nw'), req.user.id, type, cleanName, plnAmount, orig, curr, new Date().toISOString());

  if (year !== undefined && month !== undefined) {
    recordNetWorthSnapshot(req.user.id, Number(year), Number(month));
  }

  return res.status(201).json(buildUserState(req.user.id));
});

app.delete('/api/networth/items/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM networth_items WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  const y = Number(req.query.year);
  const m = Number(req.query.month);
  if (!Number.isNaN(y) && !Number.isNaN(m)) {
    recordNetWorthSnapshot(req.user.id, y, m);
  }
  return res.json(buildUserState(req.user.id));
});

app.post('/api/networth/snapshot', requireAuth, (req, res) => {
  const y = Number(req.body?.year);
  const m = Number(req.body?.month);
  if (Number.isNaN(y) || m < 0 || m > 11) {
    return res.status(400).json({ error: 'Nieprawidłowy okres.' });
  }
  recordNetWorthSnapshot(req.user.id, y, m);
  return res.json(buildUserState(req.user.id));
});

// =========================================
// BACKUP RESTORE ENDPOINT
// =========================================
app.post('/api/backup/restore', requireAuth, (req, res) => {
  const payload = req.body;
  if (!payload || typeof payload !== 'object' || !payload.data || typeof payload.data !== 'object') {
    return res.status(400).json({ error: 'Nieprawidłowy format pliku kopii zapasowej.' });
  }

  const uid = req.user.id;
  const nowIso = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM entries WHERE user_id = ?').run(uid);
    db.prepare('DELETE FROM templates WHERE user_id = ?').run(uid);
    db.prepare('DELETE FROM networth_items WHERE user_id = ?').run(uid);
    db.prepare('DELETE FROM networth_history WHERE user_id = ?').run(uid);

    if (payload.fxRates && typeof payload.fxRates === 'object') {
      const eur = Number(payload.fxRates.EUR) || DEFAULT_FX.EUR;
      const usd = Number(payload.fxRates.USD) || DEFAULT_FX.USD;
      const chf = Number(payload.fxRates.CHF) || DEFAULT_FX.CHF;
      db.prepare(
        `INSERT INTO fx_rates (user_id, eur, usd, chf) VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET eur = excluded.eur, usd = excluded.usd, chf = excluded.chf`
      ).run(uid, eur, usd, chf);
    }

    const insEntry = db.prepare(
      `INSERT INTO entries (id, user_id, year, month, category, name, amount, original_amount, currency, recurring, paid, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    Object.entries(payload.data).forEach(([periodKey, bucket]) => {
      const [yStr, mStr] = periodKey.split('-');
      const y = Number(yStr);
      const m = Number(mStr) - 1;
      if (Number.isNaN(y) || m < 0 || m > 11 || !bucket || typeof bucket !== 'object') return;

      CATEGORIES.forEach((cat) => {
        const list = Array.isArray(bucket[cat]) ? bucket[cat] : [];
        list.forEach((item) => {
          if (!item?.name || !(Number(item.amount) > 0)) return;
          const amt = Number(item.amount);
          const orig = Number(item.originalAmount) || amt;
          const curr = item.currency || 'PLN';
          insEntry.run(
            generateId('ent'),
            uid,
            y,
            m,
            cat,
            String(item.name).slice(0, 60),
            amt,
            orig,
            curr,
            item.recurring ? 1 : 0,
            item.paid ? 1 : 0,
            nowIso
          );
          upsertTemplate(uid, cat, String(item.name), amt);
        });
      });
    });

    if (payload.netWorth && typeof payload.netWorth === 'object') {
      const insNw = db.prepare(
        `INSERT INTO networth_items (id, user_id, type, name, amount, original_amount, currency, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      ['assets', 'liabilities'].forEach((type) => {
        const list = Array.isArray(payload.netWorth[type]) ? payload.netWorth[type] : [];
        list.forEach((item) => {
          if (!item?.name || !(Number(item.amount) > 0)) return;
          const amt = Number(item.amount);
          insNw.run(generateId('nw'), uid, type, String(item.name).slice(0, 60), amt, Number(item.originalAmount) || amt, item.currency || 'PLN', nowIso);
        });
      });

      const insHist = db.prepare(
        `INSERT OR REPLACE INTO networth_history (user_id, period_key, assets, liabilities, net) VALUES (?, ?, ?, ?, ?)`
      );
      if (payload.netWorth.history && typeof payload.netWorth.history === 'object') {
        Object.entries(payload.netWorth.history).forEach(([key, h]) => {
          insHist.run(uid, key, Number(h.assets) || 0, Number(h.liabilities) || 0, Number(h.net) || 0);
        });
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: 'Błąd przywracania kopii zapasowej.' });
  }

  return res.json(buildUserState(uid));
});

// =========================================
// SERVE BUILT REACT FRONTEND (SPA)
// =========================================
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Finova server running on http://localhost:${PORT}`);
  console.log(`SQLite database: ${dbPath}`);
});
