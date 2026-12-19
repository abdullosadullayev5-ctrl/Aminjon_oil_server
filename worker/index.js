/**
 * Aminjon Oil Servis — sayt, katalog va xaridorlar API'si.
 *
 *   GET /api/catalog  — hamma uchun katalog (baza bo'sh bo'lsa data: null)
 *   PUT /api/catalog  — admin o'zgarishlarini saqlash (x-admin-key sarlavhasi bilan)
 *   POST /api/records — saytga kirganlar, sotuv va onlayn yozilishlarni yozish
 *   GET /api/records  — admin uchun ro'yxatlar (x-admin-key sarlavhasi bilan)
 *   POST /api/images  — admin rasm yuklaydi (x-admin-key sarlavhasi bilan)
 *   GET/DELETE /api/images/<id> — rasmni ko'rish yoki o'chirish
 *   GET/POST /api/vehicles — mijoz kartalari: mashina raqami, moy, antifriz,
 *     filtrlar, izoh va rasmlar (faqat admin, x-admin-key sarlavhasi bilan)
 *   DELETE /api/vehicles/<id> — mijoz kartasini va uning rasmlarini o'chirish
 *   POST /api/kassa/login — ishchi kassaga parol bilan kiradi
 *   POST /api/sales — kassir sotuvni yozadi (x-kassa-key) va Telegramga xabar ketadi
 *   GET /api/sales/today — kassirning bugungi savdosi (x-kassa-key)
 *   GET /api/sales — admin uchun barcha sotuvlar va jamilar (x-admin-key)
 *   DELETE /api/sales/<id> — noto'g'ri chekni o'chirish (x-admin-key)
 *   GET/POST /api/telegram/... — botni ulash va test xabar
 *
 * Katalog va xaridorlar bazada (D1, DB binding) turadi, shuning uchun admin
 * panelda qo'shilgan mahsulot barcha tashrif buyuruvchilarga ko'rinadi va
 * telefon raqamlari ommaviy yo'lda ochilib qolmaydi.
 */

const ADMIN_KEY = 'Aminjon0929';
const MAX_PAYLOAD = 4_000_000;
const MAX_IMAGE_BYTES = 1_200_000;
const MAX_ITEMS = 30;
const PAGE_SIZE = 200;
const MAX_VEHICLE_PHOTOS = 5;
const MAX_VEHICLE_FILTERS = 12;
const VEHICLE_ID = /^[a-z0-9]{16,64}$/;
const MAX_SALE_ITEMS = 50;

/** Har bir ishchining o'z logini va paroli — faqat shu ro'yxatdagilar kassaga kiradi. */
const KASSA_WORKERS = [
  { login: 'azimbek', name: 'Azimbek', pin: 'Azimbek777' },
  { login: 'shaxruz', name: 'Shaxruz', pin: 'Shaxruz1995' },
];

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

/** Ba'zi telefonlar JPEG faylni `image/jpg` deb yuboradi — jpeg ga tenglashtiramiz. */
const normalizeImageType = (value) => {
  const type = String(value || '').split(';')[0].trim().toLowerCase();
  return type === 'image/jpg' ? 'image/jpeg' : type;
};

const CORS_METHODS = 'GET, PUT, POST, DELETE, OPTIONS';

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
          'CREATE TABLE IF NOT EXISTS records (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, name TEXT, phone TEXT, visit TEXT, total INTEGER NOT NULL DEFAULT 0, items TEXT, path TEXT, device TEXT, lang TEXT, plate TEXT NOT NULL DEFAULT \'\', car TEXT NOT NULL DEFAULT \'\', created_at TEXT NOT NULL)',
        )
        .run();
      /* Eski bazada bu ustunlar yo'q — qo'shib qo'yamiz (mavjud bo'lsa xato yutiladi). */
      await db.prepare("ALTER TABLE records ADD COLUMN plate TEXT NOT NULL DEFAULT ''").run().catch(() => {});
      await db.prepare("ALTER TABLE records ADD COLUMN car TEXT NOT NULL DEFAULT ''").run().catch(() => {});
      await db
        .prepare('CREATE INDEX IF NOT EXISTS records_kind ON records (kind, id)')
        .run();
      await db
        .prepare(
          'CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL)',
        )
        .run();
      await db
        .prepare(
          "CREATE TABLE IF NOT EXISTS vehicles (id TEXT PRIMARY KEY, plate TEXT NOT NULL DEFAULT '', car TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '', payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
        )
        .run();
      await db
        .prepare('CREATE INDEX IF NOT EXISTS vehicles_updated ON vehicles (updated_at)')
        .run();
      await db
        .prepare(
          "CREATE TABLE IF NOT EXISTS sales (id INTEGER PRIMARY KEY AUTOINCREMENT, worker TEXT NOT NULL, items TEXT NOT NULL, total INTEGER NOT NULL, payment TEXT NOT NULL DEFAULT 'cash', note TEXT, created_at TEXT NOT NULL)",
        )
        .run();
      await db.prepare('CREATE INDEX IF NOT EXISTS sales_created ON sales (created_at)').run();
      await db
        .prepare('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
        .run();
      await db
        .prepare(
          "CREATE TABLE IF NOT EXISTS reminders (id INTEGER PRIMARY KEY AUTOINCREMENT, vehicle_id TEXT NOT NULL, phone TEXT NOT NULL, message TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)",
        )
        .run();
      await db
        .prepare('CREATE INDEX IF NOT EXISTS reminders_vehicle ON reminders (vehicle_id, created_at)')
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

const bytesToBase64 = (bytes) => {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

const base64ToBytes = (value) => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

/** Galereya va mahsulot rasmlari — bazada saqlanadi va havola orqali beriladi. */
async function handleImages(request, env, id) {
  if (request.method === 'OPTIONS') return jsonResponse({ ok: true });
  if (!env.DB) return jsonResponse({ ok: false, error: "Baza ulanmagan (DB)." }, 503);

  try {
    await ensureSchema(env.DB);
  } catch (error) {
    return jsonResponse({ ok: false, error: `Baza tayyorlanmadi: ${error.message}` }, 500);
  }

  if (id) {
    const imageId = String(id).toLowerCase();
    if (!/^[a-z0-9]{16,64}$/.test(imageId)) {
      return jsonResponse({ ok: false, error: 'Rasm topilmadi.' }, 404);
    }

    if (request.method === 'DELETE') {
      if ((request.headers.get('x-admin-key') ?? '') !== ADMIN_KEY) {
        return jsonResponse({ ok: false, error: "Ruxsat yo'q." }, 401);
      }
      await env.DB.prepare('DELETE FROM images WHERE id = ?').bind(imageId).run();
      return jsonResponse({ ok: true });
    }

    if (request.method !== 'GET') {
      return jsonResponse({ ok: false, error: 'Faqat GET yoki DELETE.' }, 405);
    }

    const row = await env.DB.prepare('SELECT mime, data FROM images WHERE id = ?')
      .bind(imageId)
      .first();
    if (!row) return jsonResponse({ ok: false, error: 'Rasm topilmadi.' }, 404);

    return new Response(base64ToBytes(row.data), {
      headers: {
        'content-type': row.mime || 'image/jpeg',
        'cache-control': 'public, max-age=31536000, immutable',
      },
    });
  }

  if (request.method !== 'POST') return jsonResponse({ ok: false, error: 'Faqat POST.' }, 405);
  if ((request.headers.get('x-admin-key') ?? '') !== ADMIN_KEY) {
    return jsonResponse({ ok: false, error: "Ruxsat yo'q." }, 401);
  }

  const type = normalizeImageType(request.headers.get('content-type'));
  if (!IMAGE_TYPES.has(type)) {
    return jsonResponse({ ok: false, error: 'Faqat JPG, PNG, WebP yoki GIF rasm.' }, 415);
  }

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength === 0) return jsonResponse({ ok: false, error: "Rasm bo'sh." }, 400);
  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    return jsonResponse({ ok: false, error: "Rasm juda katta — 1.2 MB dan oshmasin." }, 413);
  }

  const imageId = crypto.randomUUID().replace(/-/g, '');
  try {
    await env.DB.prepare('INSERT INTO images (id, mime, data, created_at) VALUES (?, ?, ?, ?)')
      .bind(imageId, type, bytesToBase64(new Uint8Array(buffer)), new Date().toISOString())
      .run();
  } catch (error) {
    /* Baza vaqtincha javob bermasa ham admin aniq matn ko'rsin (oq sahifa emas). */
    return jsonResponse(
      { ok: false, error: `Rasmni bazaga saqlab bo'lmadi: ${error.message}` },
      500,
    );
  }

  return jsonResponse({ ok: true, url: `/api/images/${imageId}` });
}

/** Ko'p qatorli izoh: qator ko'chirishlar saqlanadi. */
const multiline = (value, max) => {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, max);
};

const dateText = (value) => {
  const raw = text(value, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
};

const isImageRef = (value) =>
  typeof value === 'string' && /^\/api\/images\/[a-z0-9]{16,64}$/.test(value);

/** Mijoz kartasi maydonlarini tekshirib, toza obyektga aylantiradi. */
const normalizeVehicle = (body) => ({
  name: text(body?.name, 120),
  phone: text(body?.phone, 40),
  plate: text(body?.plate, 20).toUpperCase(),
  car: text(body?.car, 120),
  oilAt: dateText(body?.oilAt),
  oilKm: text(body?.oilKm, 20),
  oilNext: dateText(body?.oilNext),
  antifreezeAt: dateText(body?.antifreezeAt),
  antifreezeNext: dateText(body?.antifreezeNext),
  filters: (Array.isArray(body?.filters) ? body.filters : [])
    .slice(0, MAX_VEHICLE_FILTERS)
    .map((row) => ({
      name: text(row?.name, 60),
      at: dateText(row?.at),
      next: dateText(row?.next),
    }))
    .filter((row) => row.name || row.at || row.next),
  note: multiline(body?.note, 600),
  photos: (Array.isArray(body?.photos) ? body.photos : [])
    .filter(isImageRef)
    .slice(0, MAX_VEHICLE_PHOTOS),
});

/**
 * Mijoz kartalari: admin mashina raqami, mashina nomi va mijoz ismini kiritadi,
 * keyin moy/antifriz/filtr sanalari va 4–5 tagacha rasmni qo'shadi.
 */
async function handleVehicles(request, env, id) {
  if (request.method === 'OPTIONS') return jsonResponse({ ok: true });
  if (!env.DB) return jsonResponse({ ok: false, error: "Baza ulanmagan (DB)." }, 503);

  if ((request.headers.get('x-admin-key') ?? '') !== ADMIN_KEY) {
    return jsonResponse({ ok: false, error: "Ruxsat yo'q." }, 401);
  }

  try {
    await ensureSchema(env.DB);
  } catch (error) {
    return jsonResponse({ ok: false, error: `Baza tayyorlanmadi: ${error.message}` }, 500);
  }

  if (id) {
    const vehicleId = String(id).toLowerCase();
    if (!VEHICLE_ID.test(vehicleId)) {
      return jsonResponse({ ok: false, error: 'Mijoz kartasi topilmadi.' }, 404);
    }
    if (request.method !== 'DELETE') {
      return jsonResponse({ ok: false, error: 'Faqat DELETE.' }, 405);
    }

    const row = await env.DB.prepare('SELECT payload FROM vehicles WHERE id = ?')
      .bind(vehicleId)
      .first();

    /* Rasm havolalari kartaga tegishli — o'chirilganda ular ham tozalanadi. */
    if (row) {
      try {
        const parsed = JSON.parse(row.payload);
        const photos = Array.isArray(parsed?.photos) ? parsed.photos : [];
        for (const src of photos) {
          if (!isImageRef(src)) continue;
          await env.DB.prepare('DELETE FROM images WHERE id = ?')
            .bind(src.slice('/api/images/'.length))
            .run();
        }
      } catch {
        /* buzuq payload rasmni tozalashga to'sqinlik qilmaydi */
      }
    }

    await env.DB.prepare('DELETE FROM vehicles WHERE id = ?').bind(vehicleId).run();
    return jsonResponse({ ok: true });
  }

  if (request.method === 'GET') {
    const rows = await env.DB.prepare(
      'SELECT id, payload, created_at, updated_at FROM vehicles ORDER BY updated_at DESC LIMIT ?',
    )
      .bind(PAGE_SIZE)
      .all();

    const vehicles = (rows.results ?? [])
      .map((row) => {
        try {
          const parsed = JSON.parse(row.payload);
          if (!parsed || typeof parsed !== 'object') return null;
          return {
            id: row.id,
            ...parsed,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          };
        } catch {
          return null;
        }
      })
      .filter((row) => row !== null);

    return jsonResponse({ ok: true, vehicles });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Faqat GET, POST yoki DELETE.' }, 405);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Ma'lumot o'qilmadi." }, 400);
  }

  const data = normalizeVehicle(body);
  if (!data.name || !data.plate || !data.car) {
    return jsonResponse(
      { ok: false, error: 'Mijoz ismi, mashina raqami va mashina nomi kerak.' },
      400,
    );
  }

  const providedId = text(body?.id, 64).toLowerCase();
  const vehicleId = VEHICLE_ID.test(providedId)
    ? providedId
    : crypto.randomUUID().replace(/-/g, '');

  const existing = await env.DB.prepare('SELECT created_at FROM vehicles WHERE id = ?')
    .bind(vehicleId)
    .first();
  const now = new Date().toISOString();
  const createdAt = existing?.created_at || now;
  const payload = JSON.stringify(data);

  await env.DB.prepare(
    'INSERT INTO vehicles (id, plate, car, name, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET plate = excluded.plate, car = excluded.car, name = excluded.name, payload = excluded.payload, updated_at = excluded.updated_at',
  )
    .bind(vehicleId, data.plate, data.car, data.name, payload, createdAt, now)
    .run();

  return jsonResponse({
    ok: true,
    vehicle: { id: vehicleId, ...data, createdAt, updatedAt: now },
  });
}

/* ---------- Saytga kirish: mijoz o'zi ismini, mashina raqami va nomini yozadi ---------- */

/** Telefonni 998XXXXXXXXX ko'rinishiga keltiradi (SMS uchun). */
const normalizePhone = (value) => {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length === 9) return `998${digits}`;
  if (digits.length === 12 && digits.startsWith('998')) return digits;
  return '';
};

/**
 * Sayt ochilishidan oldingi qisqa forma. Mashina raqami bo'yicha mavjud mijoz
 * kartasi topilsa, ism/mashina/telefon yangilanadi (xizmat tarixi saqlanadi).
 */
async function handleCheckin(request, env) {
  if (request.method === 'OPTIONS') return jsonResponse({ ok: true });
  if (!env.DB) return jsonResponse({ ok: false, error: "Baza ulanmagan (DB)." }, 503);
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Faqat POST.' }, 405);
  }

  try {
    await ensureSchema(env.DB);
  } catch (error) {
    return jsonResponse({ ok: false, error: `Baza tayyorlanmadi: ${error.message}` }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Ma'lumot o'qilmadi." }, 400);
  }

  const name = text(body?.name, 120);
  const plate = text(body?.plate, 20).toUpperCase().replace(/\s+/g, ' ').trim();
  const car = text(body?.car, 120);
  const phone = text(body?.phone, 40);

  /* Maydonlar ixtiyoriy: raqam bo'lmasa mijoz kartasi yaratilmaydi. */
  if (plate.length < 2) {
    return jsonResponse({ ok: true, skipped: true });
  }

  const existing = await env.DB.prepare(
    'SELECT id, payload, created_at FROM vehicles WHERE plate = ? ORDER BY updated_at DESC LIMIT 1',
  )
    .bind(plate)
    .first();

  let payload;
  if (existing) {
    try {
      const parsed = JSON.parse(existing.payload);
      payload = normalizeVehicle({
        ...parsed,
        name: name || parsed?.name || '',
        car: car || parsed?.car || '',
        plate,
        phone: phone || parsed?.phone || '',
      });
    } catch {
      payload = normalizeVehicle({ name, car, plate, phone });
    }
  } else {
    payload = normalizeVehicle({ name, car, plate, phone });
  }

  const now = new Date().toISOString();
  const vehicleId =
    existing?.id || `c${crypto.randomUUID().replace(/-/g, '').slice(0, 31)}`;
  const createdAt = existing?.created_at || now;

  await env.DB.prepare(
    'INSERT INTO vehicles (id, plate, car, name, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET plate = excluded.plate, car = excluded.car, name = excluded.name, payload = excluded.payload, updated_at = excluded.updated_at',
  )
    .bind(vehicleId, payload.plate, payload.car, payload.name, JSON.stringify(payload), createdAt, now)
    .run();

  return jsonResponse({
    ok: true,
    vehicle: { id: vehicleId, ...payload, createdAt, updatedAt: now },
  });
}

/* ---------- Moy almashtirish eslatmasi: muddati kelganda SMS ---------- */

const REMIND_DAYS = 7;
const REMIND_REPEAT_DAYS = 14;
const REMIND_BATCH = 20;

let eskizToken = '';
let eskizTokenAt = 0;

const smsConfigured = (env) =>
  Boolean((env.ESKIZ_EMAIL ?? '').trim() && (env.ESKIZ_PASSWORD ?? '').trim());

/** Eskiz.uz (notify.eskiz.uz) orqali token oladi; token 20 daqiqa keshlanadi. */
const eskizAuth = async (env) => {
  if (!smsConfigured(env)) return '';
  if (eskizToken && Date.now() - eskizTokenAt < 20 * 60 * 1000) return eskizToken;
  try {
    const response = await fetch('https://notify.eskiz.uz/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: (env.ESKIZ_EMAIL ?? '').trim(),
        password: (env.ESKIZ_PASSWORD ?? '').trim(),
      }),
    });
    const body = await response.json().catch(() => null);
    const token = body?.data?.token;
    if (!response.ok || !token) return '';
    eskizToken = token;
    eskizTokenAt = Date.now();
    return token;
  } catch {
    return '';
  }
};

const sendSms = async (env, phone, message) => {
  if (!smsConfigured(env)) {
    return { ok: false, unconfigured: true, error: 'SMS provayderi sozlanmagan.' };
  }
  const mobile = normalizePhone(phone);
  if (!mobile) return { ok: false, error: "Telefon raqami noto'g'ri." };

  const post = (token) =>
    fetch('https://notify.eskiz.uz/api/message/sms/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        mobile_phone: mobile,
        message: message.slice(0, 480),
        from: (env.ESKIZ_FROM ?? '').trim() || '4546',
      }),
    });

  try {
    let token = await eskizAuth(env);
    if (!token) return { ok: false, error: "SMS provayderiga ulanib bo'lmadi." };
    let response = await post(token);
    if (response.status === 401) {
      eskizToken = '';
      eskizTokenAt = 0;
      token = await eskizAuth(env);
      if (!token) return { ok: false, error: "SMS provayderiga ulanib bo'lmadi." };
      response = await post(token);
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const reason = typeof body?.message === 'string' ? body.message : `SMS xatosi (${response.status})`;
      return { ok: false, error: text(reason, 180) };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: text(error?.message, 180) || "SMS yuborilmadi." };
  }
};

const todayUz = () => new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10);

const daysBetween = (from, to) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Muddatli (oilNext 7 kun ichida yoki o'tib ketgan) mijozlarni yig'adi. */
const dueReminders = async (db) => {
  const rows = await db
    .prepare('SELECT id, payload, updated_at FROM vehicles ORDER BY updated_at DESC LIMIT 500')
    .all();
  const today = todayUz();
  const due = [];
  for (const row of rows.results ?? []) {
    let card;
    try {
      card = JSON.parse(row.payload);
    } catch {
      continue;
    }
    const oilNext = dateText(card?.oilNext);
    if (!oilNext) continue;
    const daysLeft = daysBetween(today, oilNext);
    if (daysLeft > REMIND_DAYS) continue;
    const last = await db
      .prepare('SELECT created_at FROM reminders WHERE vehicle_id = ? ORDER BY id DESC LIMIT 1')
      .bind(row.id)
      .first();
    const lastAt = last?.created_at ? Date.parse(last.created_at) : 0;
    due.push({
      id: row.id,
      name: text(card?.name, 120),
      phone: text(card?.phone, 40),
      plate: text(card?.plate, 20),
      car: text(card?.car, 120),
      oilNext,
      daysLeft,
      lastSentAt: last?.created_at || '',
      recentlySent: lastAt > Date.now() - REMIND_REPEAT_DAYS * 86_400_000,
    });
  }
  return due.sort((a, b) => a.daysLeft - b.daysLeft);
};

const reminderText = (row) =>
  `Aminjon Oil Servis: hurmatli ${row.name || 'mijoz'}, ${row.car || 'avtomobilingiz'} (${row.plate}) uchun moyni almashtirish vaqti keldi.`;

/** Navbatdagi eslatmalarni yuboradi va natijani qaytaradi. */
const runReminders = async (env, due) => {
  const result = { sent: 0, failed: 0, skipped: 0, errors: [] };
  const queue = due.filter((row) => !row.recentlySent).slice(0, REMIND_BATCH);
  for (const row of queue) {
    if (!normalizePhone(row.phone)) {
      result.skipped += 1;
      continue;
    }
    const message = reminderText(row);
    const sent = await sendSms(env, row.phone, message);
    await env.DB.prepare(
      'INSERT INTO reminders (vehicle_id, phone, message, status, created_at) VALUES (?, ?, ?, ?, ?)',
    )
      .bind(row.id, normalizePhone(row.phone), message, sent.ok ? 'sent' : 'failed', new Date().toISOString())
      .run();
    if (sent.ok) result.sent += 1;
    else {
      result.failed += 1;
      if (sent.error && result.errors.length < 3) result.errors.push(sent.error);
    }
  }
  return result;
};

/**
 * GET /api/reminders — muddatli mijozlar ro'yxati. Kuniga bir marta, SMS
 * provayderi sozlangan bo'lsa, eslatmalar avtomatik yuboriladi.
 * POST /api/reminders — qo'lda yuborish (takroriy 14 kunlik cheklov bilan).
 */
async function handleReminders(request, env) {
  if (request.method === 'OPTIONS') return jsonResponse({ ok: true });
  if (!env.DB) return jsonResponse({ ok: false, error: "Baza ulanmagan (DB)." }, 503);
  if ((request.headers.get('x-admin-key') ?? '') !== ADMIN_KEY) {
    return jsonResponse({ ok: false, error: "Ruxsat yo'q." }, 401);
  }
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Faqat GET yoki POST.' }, 405);
  }

  try {
    await ensureSchema(env.DB);
  } catch (error) {
    return jsonResponse({ ok: false, error: `Baza tayyorlanmadi: ${error.message}` }, 500);
  }

  const due = await dueReminders(env.DB);
  const configured = smsConfigured(env);
  let run = { sent: 0, failed: 0, skipped: 0, errors: [] };
  let ranToday = false;

  if (configured && due.length > 0) {
    const lastRun = await getSetting(env.DB, 'reminders:last-run');
    ranToday = lastRun === todayUz();
    if (request.method === 'POST' || !ranToday) {
      run = await runReminders(env, due);
      await setSetting(env.DB, 'reminders:last-run', todayUz());
      return jsonResponse({
        ok: true,
        reminders: await dueReminders(env.DB),
        smsConfigured: configured,
        sent: run.sent,
        failed: run.failed,
        skipped: run.skipped,
        errors: run.errors,
        auto: request.method === 'GET',
      });
    }
  }

  return jsonResponse({
    ok: true,
    reminders: due,
    smsConfigured: configured,
    sent: 0,
    failed: 0,
    skipped: 0,
    errors: run.errors,
    auto: false,
    alreadyRanToday: ranToday,
  });
}

/* ---------- Kassa: ishchi kirishi, sotuvlar va Telegram ---------- */

/** Kassa kaliti qaysi ishchiga tegishli ekanini aniqlaydi (sotuv o'z nomiga yoziladi). */
const kassaWorker = (request) => {
  const key = (request.headers.get('x-kassa-key') ?? '').trim();
  if (!key) return null;
  return KASSA_WORKERS.find((worker) => worker.pin === key) || null;
};

const getSetting = async (db, key) => {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
  return row?.value || '';
};

const setSetting = (db, key, value) =>
  db
    .prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    )
    .bind(key, value)
    .run();

const money = (value) =>
  `${Number(value || 0)
    .toLocaleString('ru-RU')
    .replace(/\u00A0|\u202F/g, ' ')} so'm`;

/**
 * Kun/oy chegaralari O'zbekiston vaqti (+5) bo'yicha hisoblanadi.
 * Ishchi nomi berilsa, faqat o'sha ishchining savdosi sanaladi.
 */
const salesSummary = async (db, worker = '') => {
  const scope = worker ? 'WHERE worker = ? AND ' : 'WHERE ';
  const binds = worker ? [worker] : [];
  const read = async (condition) => {
    const row = await db
      .prepare(
        `SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS total FROM sales ${scope}${condition}`,
      )
      .bind(...binds)
      .first();
    return { count: Number(row?.count) || 0, total: Number(row?.total) || 0 };
  };
  return {
    today: await read("date(created_at, '+5 hours') = date('now', '+5 hours')"),
    month: await read(
      "strftime('%Y-%m', created_at, '+5 hours') = strftime('%Y-%m', 'now', '+5 hours')",
    ),
    all: await read('1 = 1'),
  };
};

/** Bugungi savdo ishchilar bo'yicha — admin panelda har birining hisobi ko'rinadi. */
const workerTotals = async (db) => {
  const rows = await db
    .prepare(
      "SELECT worker, COUNT(*) AS count, COALESCE(SUM(total), 0) AS total FROM sales WHERE date(created_at, '+5 hours') = date('now', '+5 hours') GROUP BY worker ORDER BY total DESC",
    )
    .all();
  return (rows.results ?? []).map((row) => ({
    worker: row.worker || 'Ishchi',
    count: Number(row.count) || 0,
    total: Number(row.total) || 0,
  }));
};

const toSale = (row) => {
  let items = [];
  try {
    const parsed = JSON.parse(row.items ?? '[]');
    if (Array.isArray(parsed)) {
      items = parsed.slice(0, MAX_SALE_ITEMS).map((line) => ({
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
    worker: row.worker || 'Ishchi',
    items,
    total: Number(row.total) || 0,
    payment: row.payment === 'card' ? 'card' : 'cash',
    note: row.note || '',
  };
};

const telegramCall = async (env, method, payload) => {
  const token = (env.TELEGRAM_BOT_TOKEN ?? '').trim();
  if (!token) return { ok: false, error: 'Bot tokeni sozlanmagan (TELEGRAM_BOT_TOKEN).' };
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload ?? {}),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.ok) {
      return { ok: false, error: body?.description || `Telegram xatosi (${response.status}).` };
    }
    return { ok: true, result: body.result };
  } catch {
    return { ok: false, error: "Telegram bilan aloqa yo'q." };
  }
};

const telegramChat = async (env) =>
  (env.TELEGRAM_CHAT_ID ?? '').trim() || (env.DB ? await getSetting(env.DB, 'telegram_chat_id') : '');

const chatLabel = (chat) =>
  [chat?.title, chat?.username ? `@${chat.username}` : '', [chat?.first_name, chat?.last_name].filter(Boolean).join(' ')]
    .filter(Boolean)[0] || String(chat?.id ?? '');

/** Har bir sotuvdan keyin egasining Telegramiga chek yuboriladi. */
const notifySale = async (env, sale) => {
  const chatId = await telegramChat(env);
  if (!chatId) return false;

  const at = new Date(Date.now() + 5 * 3600 * 1000).toISOString();
  const lines = [
    '🧾 Yangi sotuv — Aminjon oil servis',
    `Ishchi: ${sale.worker}`,
    `To'lov: ${sale.payment === 'card' ? 'Karta' : 'Naqd'}`,
    '',
    ...sale.items.map((line) => `• ${line.name} ×${line.qty} — ${money(line.price * line.qty)}`),
    '',
    `Jami: ${money(sale.total)}`,
    `${at.slice(8, 10)}.${at.slice(5, 7)}.${at.slice(0, 4)}, ${at.slice(11, 16)}`,
  ];
  if (sale.note) lines.push(`Izoh: ${sale.note}`);

  const sent = await telegramCall(env, 'sendMessage', {
    chat_id: chatId,
    text: lines.join('\n'),
    disable_web_page_preview: true,
  });
  return sent.ok;
};

async function handleKassaLogin(request, env) {
  if (request.method === 'OPTIONS') return jsonResponse({ ok: true });
  if (request.method !== 'POST') return jsonResponse({ ok: false, error: 'Faqat POST.' }, 405);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Ma'lumot o'qilmadi." }, 400);
  }

  const login = text(body?.login, 60).toLowerCase();
  const pin = text(body?.pin, 60);
  const worker = KASSA_WORKERS.find((item) => item.login === login && item.pin === pin);
  if (!worker) {
    return jsonResponse({ ok: false, error: "Login yoki parol noto'g'ri." }, 401);
  }
  return jsonResponse({ ok: true, worker: worker.name, key: worker.pin });
}

async function handleSales(request, env, id, today) {
  if (request.method === 'OPTIONS') return jsonResponse({ ok: true });
  if (!env.DB) return jsonResponse({ ok: false, error: "Baza ulanmagan (DB)." }, 503);

  try {
    await ensureSchema(env.DB);
  } catch (error) {
    return jsonResponse({ ok: false, error: `Baza tayyorlanmadi: ${error.message}` }, 500);
  }

  if (id) {
    if ((request.headers.get('x-admin-key') ?? '') !== ADMIN_KEY) {
      return jsonResponse({ ok: false, error: "Ruxsat yo'q." }, 401);
    }
    if (request.method !== 'DELETE') return jsonResponse({ ok: false, error: 'Faqat DELETE.' }, 405);
    if (!/^\d+$/.test(id)) return jsonResponse({ ok: false, error: 'Chek topilmadi.' }, 404);
    await env.DB.prepare('DELETE FROM sales WHERE id = ?').bind(Number(id)).run();
    return jsonResponse({ ok: true });
  }

  const worker = kassaWorker(request);

  if (today) {
    if (!worker) {
      return jsonResponse({ ok: false, error: 'Sessiya eskirgan — qaytadan kiring.' }, 401);
    }
    if (request.method !== 'GET') return jsonResponse({ ok: false, error: 'Faqat GET.' }, 405);
    const summary = await salesSummary(env.DB, worker.name);
    return jsonResponse({ ok: true, today: summary.today });
  }

  if (request.method === 'GET') {
    if ((request.headers.get('x-admin-key') ?? '') !== ADMIN_KEY) {
      return jsonResponse({ ok: false, error: "Ruxsat yo'q." }, 401);
    }

    const rows = await env.DB.prepare(
      'SELECT id, worker, items, total, payment, note, created_at FROM sales ORDER BY id DESC LIMIT ?',
    )
      .bind(PAGE_SIZE)
      .all();

    return jsonResponse({
      ok: true,
      sales: (rows.results ?? []).map(toSale),
      totals: await salesSummary(env.DB),
      workers: await workerTotals(env.DB),
    });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Faqat GET yoki POST.' }, 405);
  }

  if (!worker) {
    return jsonResponse({ ok: false, error: 'Sessiya eskirgan — qaytadan kiring.' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Ma'lumot o'qilmadi." }, 400);
  }

  /* Ishchi nomi faqat serverdan olinadi — mijoz boshqa nom yozib yubora olmaydi. */
  const workerName = worker.name;
  const items = (Array.isArray(body?.items) ? body.items : [])
    .slice(0, MAX_SALE_ITEMS)
    .map((line) => ({
      name: text(line?.name, 120),
      qty: Math.min(Math.max(Number(line?.qty) || 1, 1), 999),
      price: Math.min(Math.max(Number(line?.price) || 0, 0), 1_000_000_000),
    }))
    .filter((line) => line.name);

  const total = items.reduce((sum, line) => sum + line.qty * line.price, 0);
  if (items.length === 0 || total <= 0) {
    return jsonResponse({ ok: false, error: "Chekda kamida bitta tovar bo'lishi kerak." }, 400);
  }

  const payment = body?.payment === 'card' ? 'card' : 'cash';
  const note = multiline(body?.note, 300);
  const createdAt = new Date().toISOString();

  const written = await env.DB.prepare(
    'INSERT INTO sales (worker, items, total, payment, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(workerName, JSON.stringify(items), Math.round(total), payment, note, createdAt)
    .run();

  const sale = {
    id: Number(written.meta?.last_row_id) || 0,
    at: createdAt,
    worker: workerName,
    items,
    total: Math.round(total),
    payment,
    note,
  };

  let notified = false;
  try {
    notified = await notifySale(env, sale);
  } catch {
    notified = false;
  }

  const summary = await salesSummary(env.DB, workerName);
  return jsonResponse({ ok: true, sale, notified, today: summary.today });
}

async function handleTelegram(request, env, action) {
  if (request.method === 'OPTIONS') return jsonResponse({ ok: true });
  if (!env.DB) return jsonResponse({ ok: false, error: "Baza ulanmagan (DB)." }, 503);

  if ((request.headers.get('x-admin-key') ?? '') !== ADMIN_KEY) {
    return jsonResponse({ ok: false, error: "Ruxsat yo'q." }, 401);
  }

  try {
    await ensureSchema(env.DB);
  } catch (error) {
    return jsonResponse({ ok: false, error: `Baza tayyorlanmadi: ${error.message}` }, 500);
  }

  if (action === 'status') {
    const chat = await telegramChat(env);
    return jsonResponse({
      ok: true,
      bot: Boolean((env.TELEGRAM_BOT_TOKEN ?? '').trim()),
      chat: chat || null,
      label: chat ? await getSetting(env.DB, 'telegram_chat') : '',
    });
  }

  if (request.method !== 'POST') return jsonResponse({ ok: false, error: 'Faqat POST.' }, 405);

  if (action === 'link') {
    const updates = await telegramCall(env, 'getUpdates', { limit: 20, timeout: 0 });
    if (!updates.ok) return jsonResponse({ ok: false, error: updates.error }, 502);

    const list = Array.isArray(updates.result) ? updates.result : [];
    const found = [...list]
      .reverse()
      .map((row) => row?.message?.chat ?? row?.channel_post?.chat ?? row?.my_chat_member?.chat)
      .find((chat) => chat?.id);

    if (!found) {
      return jsonResponse(
        {
          ok: false,
          error: "Botga hali xabar kelmagan. Telegramda botga /start yozib, qayta urinib ko'ring.",
        },
        404,
      );
    }

    await setSetting(env.DB, 'telegram_chat_id', String(found.id));
    await setSetting(env.DB, 'telegram_chat', chatLabel(found));
    return jsonResponse({ ok: true, chat: String(found.id), label: chatLabel(found) });
  }

  if (action === 'test') {
    const chat = await telegramChat(env);
    if (!chat) {
      return jsonResponse({ ok: false, error: 'Avval botni ulang (/start yozib, «Botni ulash»).' }, 400);
    }
    const sent = await telegramCall(env, 'sendMessage', {
      chat_id: chat,
      text: "✅ Aminjon oil servis kassasi ulandi. Endi har bir sotuv shu yerga keladi.",
    });
    if (!sent.ok) return jsonResponse({ ok: false, error: sent.error }, 502);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ ok: false, error: 'Topilmadi.' }, 404);
}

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
      `SELECT id, created_at, name, phone, plate, car, path, device, lang FROM records WHERE kind = 'visit' ORDER BY id DESC LIMIT ?`,
    )
      .bind(PAGE_SIZE)
      .all();

    /* Har bir mijoz necha marta va oxirgi marta qachon kirgani. */
    const visitors = await env.DB.prepare(
      `SELECT COALESCE(NULLIF(plate, ''), name) AS visitor_key, MAX(name) AS name, MAX(plate) AS plate, MAX(car) AS car, MAX(phone) AS phone, COUNT(*) AS visits, MAX(created_at) AS last_at FROM records WHERE kind = 'visit' AND (plate <> '' OR name <> '') GROUP BY COALESCE(NULLIF(plate, ''), name) ORDER BY last_at DESC LIMIT ?`,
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
        name: row.name || '',
        phone: row.phone || '',
        plate: row.plate || '',
        car: row.car || '',
        path: row.path || '#/',
        device: row.device || 'Qurilma',
        lang: row.lang || '—',
      })),
      visitors: (visitors.results ?? []).map((row) => ({
        key: row.visitor_key || '',
        name: row.name || '',
        phone: row.phone || '',
        plate: row.plate || '',
        car: row.car || '',
        count: Number(row.visits) || 0,
        lastAt: row.last_at || '',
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
      'INSERT INTO records (kind, name, phone, visit, total, items, path, device, lang, plate, car, created_at) VALUES (?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, ?, ?)',
    )
      .bind(
        'visit',
        text(body?.name, 120),
        text(body?.phone, 40),
        '',
        text(body?.path, 300) || '#/',
        text(body?.device, 40) || 'Qurilma',
        text(body?.lang, 40) || '—',
        text(body?.plate, 20).toUpperCase(),
        text(body?.car, 120),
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
    if (url.pathname === '/api/checkin') return handleCheckin(request, env);
    if (url.pathname === '/api/reminders') return handleReminders(request, env);
    if (url.pathname === '/api/kassa/login') return handleKassaLogin(request, env);
    if (url.pathname === '/api/sales/today') return handleSales(request, env, null, true);
    if (url.pathname === '/api/sales') return handleSales(request, env, null, false);
    if (url.pathname.startsWith('/api/sales/')) {
      return handleSales(request, env, url.pathname.slice('/api/sales/'.length), false);
    }
    if (url.pathname === '/api/telegram/status') return handleTelegram(request, env, 'status');
    if (url.pathname === '/api/telegram/link') return handleTelegram(request, env, 'link');
    if (url.pathname === '/api/telegram/test') return handleTelegram(request, env, 'test');
    if (url.pathname === '/api/vehicles') return handleVehicles(request, env, null);
    if (url.pathname.startsWith('/api/vehicles/')) {
      return handleVehicles(request, env, url.pathname.slice('/api/vehicles/'.length));
    }
    if (url.pathname === '/api/images') return handleImages(request, env, null);
    if (url.pathname.startsWith('/api/images/')) {
      return handleImages(request, env, url.pathname.slice('/api/images/'.length));
    }
    if (url.pathname.startsWith('/api/')) return jsonResponse({ ok: false, error: 'Topilmadi.' }, 404);

    return env.ASSETS.fetch(request);
  },
};
