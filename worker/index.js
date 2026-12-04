/**
 * Aminjon Oil Servis — sayt, katalog va xaridorlar API'si.
 *
 *   GET /api/catalog  — hamma uchun katalog (baza bo'sh bo'lsa data: null)
 *   PUT /api/catalog  — admin o'zgarishlarini saqlash (x-admin-key sarlavhasi bilan)
 *   POST /api/records — saytga kirganlar, sotuv va onlayn yozilishlarni yozish
 *   GET /api/records  — admin uchun ro'yxatlar (x-admin-key sarlavhasi bilan)
 *
 * Katalog va xaridorlar bazada (D1, DB binding) turadi, shuning uchun admin
 * panelda qo'shilgan mahsulot barcha tashrif buyuruvchilarga ko'rinadi va
 * telefon raqamlari ommaviy yo'lda ochilib qolmaydi.
 */

const ADMIN_KEY = 'Aminjon0929';
const MAX_PAYLOAD = 4_000_000;
const MAX_ITEMS = 30;
const PAGE_SIZE = 200;

const CORS_METHODS = 'GET, PUT, POST, OPTIONS';

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, x-admin-key',
  'access-control-allow-methods': CORS_METHODS,
};

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...corsHeaders,
    },
  });

let schemaReady;

const ensureSchema = (db) => {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db
        .prepare(
          'CREATE TABLE IF NOT EXISTS catalog (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL)',
        )
        .run();
      await db
        .prepare(
          'CREATE TABLE IF NOT EXISTS records (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, name TEXT, phone TEXT, visit TEXT, total INTEGER NOT NULL DEFAULT 0, items TEXT, path TEXT, device TEXT, lang TEXT, created_at TEXT NOT NULL)',
        )
        .run();
      await db
        .prepare('CREATE INDEX IF NOT EXISTS records_kind ON records (kind, id)')
        .run();
    })().catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  }
  return schemaReady;
};

const isCatalog = (value) =>
  Boolean(value) &&
  typeof value === 'object' &&
  Array.isArray(value.products) &&
  Array.isArray(value.cars) &&
  Array.isArray(value.services) &&
  Array.isArray(value.promos);

async function handleCatalog(request, env) {
  if (request.method === 'OPTIONS') return jsonResponse({ ok: true });
  if (!env.DB) return jsonResponse({ ok: false, error: "Baza ulanmagan (DB)." }, 503);

  try {
    await ensureSchema(env.DB);
  } catch (error) {
    return jsonResponse({ ok: false, error: `Baza tayyorlanmadi: ${error.message}` }, 500);
  }

  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT payload, updated_at FROM catalog WHERE id = 1').first();
    if (!row) return jsonResponse({ ok: true, data: null, updatedAt: null });
    try {
      return jsonResponse({ ok: true, data: JSON.parse(row.payload), updatedAt: row.updated_at });
    } catch {
      return jsonResponse({ ok: false, error: "Saqlangan ma'lumot o'qilmadi." }, 500);
    }
  }

  if (request.method === 'PUT' || request.method === 'POST') {
    if ((request.headers.get('x-admin-key') ?? '') !== ADMIN_KEY) {
      return jsonResponse({ ok: false, error: "Ruxsat yo'q." }, 401);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ ok: false, error: "Ma'lumot o'qilmadi." }, 400);
    }

    const data = body?.data;
    if (!isCatalog(data)) {
      return jsonResponse({ ok: false, error: "Ma'lumot shakli noto'g'ri." }, 400);
    }

    const payload = JSON.stringify(data);
    if (payload.length > MAX_PAYLOAD) {
      return jsonResponse({ ok: false, error: "Ma'lumot juda katta — rasmlarni kamaytiring." }, 413);
    }

    const updatedAt = new Date().toISOString();
    await env.DB.prepare(
      'INSERT INTO catalog (id, payload, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at',
    )
      .bind(payload, updatedAt)
      .run();

    return jsonResponse({ ok: true, updatedAt });
  }

  return jsonResponse({ ok: false, error: 'Faqat GET yoki PUT.' }, 405);
}

/** Matn maydonini kesib, xavfsiz satrga aylantiradi. */
const text = (value, max) => {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(/\s+/g, ' ').trim().slice(0, max);
};

const KINDS = new Set(['visit', 'order', 'booking']);

/** Ro'yxatlar uchun qator: items JSON satridan xavfsiz massivga. */
const toCustomer = (row) => {
  let items = [];
  try {
    const parsed = JSON.parse(row.items ?? '[]');
    if (Array.isArray(parsed)) {
      items = parsed.slice(0, MAX_ITEMS).map((line) => ({
        name: text(line?.name, 120),
        qty: Number(line?.qty) || 1,
        price: Number(line?.price) || 0,
      }));
    }
  } catch {
    items = [];
  }
  return {
    id: row.id,
    at: row.created_at,
    kind: row.kind === 'booking' ? 'booking' : 'order',
    name: row.name || 'Nomaʼlum',
    phone: row.phone || '',
    visit: row.visit || '',
    total: Number(row.total) || 0,
    items,
  };
};

async function handleRecords(request, env) {
  if (request.method === 'OPTIONS') return jsonResponse({ ok: true });
  if (!env.DB) return jsonResponse({ ok: false, error: "Baza ulanmagan (DB)." }, 503);

  try {
    await ensureSchema(env.DB);
  } catch (error) {
    return jsonResponse({ ok: false, error: `Baza tayyorlanmadi: ${error.message}` }, 500);
  }

  if (request.method === 'GET') {
    if ((request.headers.get('x-admin-key') ?? '') !== ADMIN_KEY) {
      return jsonResponse({ ok: false, error: "Ruxsat yo'q." }, 401);
    }

    const visits = await env.DB.prepare(
      `SELECT id, created_at, path, device, lang FROM records WHERE kind = 'visit' ORDER BY id DESC LIMIT ?`,
    )
      .bind(PAGE_SIZE)
      .all();

    const customers = await env.DB.prepare(
      `SELECT id, created_at, kind, name, phone, visit, total, items FROM records WHERE kind IN ('order', 'booking') ORDER BY id DESC LIMIT ?`,
    )
      .bind(PAGE_SIZE)
      .all();

    return jsonResponse({
      ok: true,
      visits: (visits.results ?? []).map((row) => ({
        id: row.id,
        at: row.created_at,
        path: row.path || '#/',
        device: row.device || 'Qurilma',
        lang: row.lang || '—',
      })),
      customers: (customers.results ?? []).map(toCustomer),
    });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Faqat GET yoki POST.' }, 405);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Ma'lumot o'qilmadi." }, 400);
  }

  const kind = text(body?.type, 20);
  if (!KINDS.has(kind)) {
    return jsonResponse({ ok: false, error: "Ma'lumot turi noto'g'ri." }, 400);
  }

  const createdAt = new Date().toISOString();

  if (kind === 'visit') {
    await env.DB.prepare(
      'INSERT INTO records (kind, name, phone, visit, total, items, path, device, lang, created_at) VALUES (?, ?, ?, ?, 0, NULL, ?, ?, ?, ?)',
    )
      .bind(
        'visit',
        '',
        '',
        '',
        text(body?.path, 300) || '#/',
        text(body?.device, 40) || 'Qurilma',
        text(body?.lang, 40) || '—',
        createdAt,
      )
      .run();

    return jsonResponse({ ok: true });
  }

  const name = text(body?.name, 120);
  const phone = text(body?.phone, 40);

  if (!name || !phone) {
    return jsonResponse({ ok: false, error: 'Ism va telefon kerak.' }, 400);
  }

  const items = (Array.isArray(body?.items) ? body.items : [])
    .slice(0, MAX_ITEMS)
    .map((line) => ({
      name: text(line?.name, 120),
      qty: Math.min(Math.max(Number(line?.qty) || 1, 0), 999),
      price: Math.min(Math.max(Number(line?.price) || 0, 0), 1_000_000_000),
    }));

  const total = Math.min(
    Math.max(Number(body?.total) || 0, 0),
    1_000_000_000,
  );

  await env.DB.prepare(
    'INSERT INTO records (kind, name, phone, visit, total, items, path, device, lang, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(
      kind,
      name,
      phone,
      text(body?.visit, 60),
      Math.round(total),
      JSON.stringify(items),
      '',
      '',
      '',
      createdAt,
    )
    .run();

  return jsonResponse({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/catalog') return handleCatalog(request, env);
    if (url.pathname === '/api/records') return handleRecords(request, env);
    if (url.pathname.startsWith('/api/')) return jsonResponse({ ok: false, error: 'Topilmadi.' }, 404);

    return env.ASSETS.fetch(request);
  },
};
