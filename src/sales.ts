import { adminKey } from './auth';

/**
 * Kassa: ishchi parol bilan kiradi va har bir sotuvni yozadi.
 * Sotuvlar D1 bazasidagi `sales` jadvaliga tushadi, admin panelda jami
 * summalar ko'rinadi, egasining Telegramiga esa chek yuboriladi.
 */

const SESSION_KEY = 'aminjon-oil-servis:kassa-session';
const TIMEOUT = 15000;

export type SaleLine = {
  name: string;
  qty: number;
  price: number;
};

export type Totals = {
  count: number;
  total: number;
};

export type Sale = {
  id: number;
  at: string;
  worker: string;
  items: SaleLine[];
  total: number;
  payment: 'cash' | 'card';
  note: string;
};

export type SalesSummary = {
  today: Totals;
  month: Totals;
  all: Totals;
};

export type WorkerTotal = {
  worker: string;
  count: number;
  total: number;
};

export type TelegramStatus = {
  bot: boolean;
  chat: string | null;
  label: string;
};

export type KassaSession = {
  key: string;
  worker: string;
};

export type SellResult = {
  sale: Sale;
  today: Totals;
  notified: boolean;
};

const asText = (value: unknown): string => (typeof value === 'string' ? value : '');
const asNumber = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT);
  try {
    return await fetch(path, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

const readJson = async (response: Response): Promise<Record<string, unknown> | null> => {
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
};

const failMessage = (body: Record<string, unknown> | null, fallback: string): string =>
  asText(body?.error) || fallback;

/* ---------- Sessiya ---------- */

export function loadKassaSession(): KassaSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<KassaSession>;
    if (!parsed.key || !parsed.worker) return null;
    return { key: String(parsed.key), worker: String(parsed.worker) };
  } catch {
    return null;
  }
}

export function saveKassaSession(session: KassaSession): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* sessiya saqlanmasa ham kassa ishlaydi */
  }
}

export function clearKassaSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* hech narsa qilmaymiz */
  }
}

/** Ishchi login/parolini serverda tekshiradi; kalit va ishchi ismini qaytaradi. */
export async function kassaLogin(
  login: string,
  pin: string,
): Promise<{ key: string; worker: string }> {
  const response = await call('/api/kassa/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ login, pin }),
  });
  const body = await readJson(response);
  if (!response.ok || body?.ok === false) {
    throw new Error(failMessage(body, "Login yoki parol noto'g'ri."));
  }
  const key = asText(body?.key);
  const worker = asText(body?.worker);
  if (!key || !worker) throw new Error("Serverdan noto'g'ri javob keldi.");
  return { key, worker };
}

/* ---------- Sotuvlar ---------- */

function toLine(row: unknown): SaleLine {
  const item = (row ?? {}) as Record<string, unknown>;
  return {
    name: asText(item.name),
    qty: asNumber(item.qty) || 1,
    price: asNumber(item.price),
  };
}

function toSale(row: unknown): Sale | null {
  if (!row || typeof row !== 'object') return null;
  const item = row as Record<string, unknown>;
  if (!asNumber(item.id)) return null;
  return {
    id: asNumber(item.id),
    at: asText(item.at),
    worker: asText(item.worker) || 'Ishchi',
    items: (Array.isArray(item.items) ? item.items : []).map(toLine),
    total: asNumber(item.total),
    payment: item.payment === 'card' ? 'card' : 'cash',
    note: asText(item.note),
  };
}

const toTotals = (value: unknown): Totals => {
  const item = (value ?? {}) as Record<string, unknown>;
  return { count: asNumber(item.count), total: asNumber(item.total) };
};

export async function sell(
  input: { items: SaleLine[]; payment: 'cash' | 'card'; note: string },
  key: string,
): Promise<SellResult> {
  const response = await call('/api/sales', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-kassa-key': key },
    body: JSON.stringify(input),
  });
  const body = await readJson(response);
  if (!response.ok || body?.ok === false) {
    throw new Error(failMessage(body, "Sotuvni saqlab bo'lmadi. Qayta urinib ko'ring."));
  }
  const sale = toSale(body?.sale);
  if (!sale) throw new Error("Serverdan noto'g'ri javob keldi.");
  return {
    sale,
    today: toTotals(body?.today),
    notified: body?.notified === true,
  };
}

export async function fetchKassaToday(key: string): Promise<Totals> {
  try {
    const response = await call('/api/sales/today', {
      headers: { accept: 'application/json', 'x-kassa-key': key },
      cache: 'no-store',
    });
    if (!response.ok) return { count: 0, total: 0 };
    const body = await readJson(response);
    return toTotals(body?.today);
  } catch {
    return { count: 0, total: 0 };
  }
}

const EMPTY_SUMMARY: SalesSummary = {
  today: { count: 0, total: 0 },
  month: { count: 0, total: 0 },
  all: { count: 0, total: 0 },
};

/** Admin uchun barcha sotuvlar, jamilar va ishchilar bo'yicha bugungi hisob. */
export async function fetchSales(): Promise<{
  sales: Sale[];
  totals: SalesSummary;
  workers: WorkerTotal[];
}> {
  try {
    const response = await call('/api/sales', {
      headers: { accept: 'application/json', 'x-admin-key': adminKey() },
      cache: 'no-store',
    });
    if (!response.ok) return { sales: [], totals: EMPTY_SUMMARY, workers: [] };
    const body = await readJson(response);
    const rows = Array.isArray(body?.sales) ? body.sales : [];
    const totals = (body?.totals ?? {}) as Record<string, unknown>;
    const workerRows = Array.isArray(body?.workers) ? body.workers : [];
    return {
      sales: rows.map(toSale).filter((row): row is Sale => row !== null),
      totals: {
        today: toTotals(totals.today),
        month: toTotals(totals.month),
        all: toTotals(totals.all),
      },
      workers: workerRows.map((row) => {
        const item = (row ?? {}) as Record<string, unknown>;
        return {
          worker: asText(item.worker) || 'Ishchi',
          count: asNumber(item.count),
          total: asNumber(item.total),
        };
      }),
    };
  } catch {
    return { sales: [], totals: EMPTY_SUMMARY, workers: [] };
  }
}

export async function removeSale(id: number): Promise<void> {
  const response = await call(`/api/sales/${id}`, {
    method: 'DELETE',
    headers: { 'x-admin-key': adminKey() },
  });
  if (!response.ok) {
    const body = await readJson(response);
    throw new Error(failMessage(body, "Chekni o'chirib bo'lmadi."));
  }
}

/* ---------- Telegram ---------- */

export async function fetchTelegramStatus(): Promise<TelegramStatus> {
  try {
    const response = await call('/api/telegram/status', {
      headers: { accept: 'application/json', 'x-admin-key': adminKey() },
      cache: 'no-store',
    });
    if (!response.ok) return { bot: false, chat: null, label: '' };
    const body = await readJson(response);
    return {
      bot: body?.bot === true,
      chat: body?.chat ? String(body.chat) : null,
      label: asText(body?.label),
    };
  } catch {
    return { bot: false, chat: null, label: '' };
  }
}

export async function linkTelegram(): Promise<{ chat: string; label: string }> {
  const response = await call('/api/telegram/link', {
    method: 'POST',
    headers: { 'x-admin-key': adminKey() },
  });
  const body = await readJson(response);
  if (!response.ok || body?.ok === false) {
    throw new Error(failMessage(body, "Botni ulab bo'lmadi."));
  }
  return { chat: asText(body?.chat), label: asText(body?.label) };
}

export async function testTelegram(): Promise<void> {
  const response = await call('/api/telegram/test', {
    method: 'POST',
    headers: { 'x-admin-key': adminKey() },
  });
  if (!response.ok) {
    const body = await readJson(response);
    throw new Error(failMessage(body, 'Test xabar yuborilmadi.'));
  }
}
