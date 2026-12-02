/**
 * Aminjon Oil Servis — sayt va umumiy katalog API'si.
 *
 *   GET /api/catalog  — hamma uchun katalog (baza bo'sh bo'lsa data: null)
 *   PUT /api/catalog  — admin o'zgarishlarini saqlash (x-admin-key sarlavhasi bilan)
 *
 * Katalog bazada (D1, DB binding) bitta yozuv sifatida turadi, shuning uchun
 * admin panelda qo'shilgan mahsulot barcha tashrif buyuruvchilarga ko'rinadi.
 */

const ADMIN_KEY = 'Aminjon0929';
const MAX_PAYLOAD = 4_000_000;

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, x-admin-key',
  'access-control-allow-methods': 'GET, PUT, OPTIONS',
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
    schemaReady = db
      .prepare(
        'CREATE TABLE IF NOT EXISTS catalog (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL)',
      )
      .run()
      .catch((error) => {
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/catalog') return handleCatalog(request, env);
    if (url.pathname.startsWith('/api/')) return jsonResponse({ ok: false, error: 'Topilmadi.' }, 404);

    return env.ASSETS.fetch(request);
  },
};
