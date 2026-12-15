import { apiFetch } from './api';
import { adminKey } from './auth';
import type { CustomerEntry } from './checkin';

const ENDPOINT = '/api/records';
const VISIT_KEY = 'aminjon-oil-servis:visit-tracked';
const TIMEOUT = 8000;

export type VisitRecord = {
  id: number;
  at: string;
  name: string;
  phone: string;
  plate: string;
  car: string;
  path: string;
  device: string;
  lang: string;
};

/** Bitta mijoz (mashina raqami yoki ismi bo'yicha) necha marta kirgani. */
export type VisitorSummary = {
  key: string;
  name: string;
  phone: string;
  plate: string;
  car: string;
  count: number;
  lastAt: string;
};

export type CustomerItem = {
  name: string;
  qty: number;
  price: number;
};

export type CustomerRecord = {
  id: number;
  at: string;
  kind: 'order' | 'booking';
  name: string;
  phone: string;
  visit: string;
  total: number;
  items: CustomerItem[];
};

/** Tarmoq osilib qolsa sayt yoki admin kutib qolmasligi uchun vaqt chegarasi. */
async function request(path: string, init: RequestInit = {}): Promise<unknown> {
  try {
    const response = await apiFetch(path, init, TIMEOUT);
    if (!response.ok) return null;
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

const isMobile = (): boolean =>
  /Mobi|Android|iPhone|iPad|iPod|Opera Mini/i.test(navigator.userAgent);

/**
 * Saytga kirgan xaridorni yozib qo'yadi: ismi, mashina raqami va nomi, telefoni,
 * qachon va qaysi qurilmadan kirgani. Bitta sessiyada sahifa yangilansa ham
 * takror yozilmaydi.
 */
export function trackVisit(entry?: CustomerEntry | null): void {
  try {
    if (window.sessionStorage.getItem(VISIT_KEY) === '1') return;
    window.sessionStorage.setItem(VISIT_KEY, '1');
  } catch {
    /* sessionStorage yopiq bo'lsa ham davom etamiz */
  }

  void request(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      type: 'visit',
      name: entry?.name ?? '',
      phone: entry?.phone ?? '',
      plate: entry?.plate ?? '',
      car: entry?.car ?? '',
      path: window.location.hash || '#/',
      device: isMobile() ? 'Mobil' : 'Kompyuter',
      lang: navigator.language || '—',
    }),
  });
}

/** Sotuv yoki onlayn yozilishni umumiy bazaga saqlaydi. */
export async function saveCustomerRecord(input: {
  kind: 'order' | 'booking';
  name: string;
  phone: string;
  visit?: string;
  total?: number;
  items?: CustomerItem[];
}): Promise<void> {
  await request(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      type: input.kind,
      name: input.name.trim() || 'Nomaʼlum',
      phone: input.phone.trim(),
      visit: input.visit ?? '',
      total: input.total ?? 0,
      items: (input.items ?? []).map((item) => ({
        name: item.name,
        qty: item.qty,
        price: item.price,
      })),
    }),
  });
}

type LogsPayload = {
  ok?: boolean;
  visits?: unknown;
  visitors?: unknown;
  customers?: unknown;
};

const asTime = (value: unknown): string =>
  typeof value === 'string' ? value : '';

const byNewest = (a: { at: string }, b: { at: string }): number =>
  b.at.localeCompare(a.at);

function toVisit(row: unknown): VisitRecord | null {
  if (!row || typeof row !== 'object') return null;
  const item = row as Record<string, unknown>;
  return {
    id: Number(item.id) || 0,
    at: asTime(item.at),
    name: asTime(item.name),
    phone: asTime(item.phone),
    plate: asTime(item.plate),
    car: asTime(item.car),
    path: asTime(item.path) || '#/',
    device: asTime(item.device) || 'Qurilma',
    lang: asTime(item.lang) || '—',
  };
}

function toVisitor(row: unknown): VisitorSummary | null {
  if (!row || typeof row !== 'object') return null;
  const item = row as Record<string, unknown>;
  const key = asTime(item.key);
  if (!key) return null;
  return {
    key,
    name: asTime(item.name),
    phone: asTime(item.phone),
    plate: asTime(item.plate),
    car: asTime(item.car),
    count: Number(item.count) || 0,
    lastAt: asTime(item.lastAt),
  };
}

function toCustomer(row: unknown): CustomerRecord | null {
  if (!row || typeof row !== 'object') return null;
  const item = row as Record<string, unknown>;
  const lines = Array.isArray(item.items) ? item.items : [];
  return {
    id: Number(item.id) || 0,
    at: asTime(item.at),
    kind: item.kind === 'booking' ? 'booking' : 'order',
    name: asTime(item.name) || 'Nomaʼlum',
    phone: asTime(item.phone),
    visit: asTime(item.visit),
    total: Number(item.total) || 0,
    /* Bo'sh yoki buzuq ro'yxat butun admin sahifasini yiqitmasligi kerak. */
    items: lines.map((line) => {
      const entry = (line ?? {}) as Record<string, unknown>;
      return {
        name: asTime(entry.name),
        qty: Number(entry.qty) || 1,
        price: Number(entry.price) || 0,
      };
    }),
  };
}

/** Admin uchun: saytga kirganlar va xaridorlar ro'yxatlari. */
export async function fetchRecords(): Promise<{
  visits: VisitRecord[];
  visitors: VisitorSummary[];
  customers: CustomerRecord[];
}> {
  const payload = (await request(ENDPOINT, {
    headers: { 'x-admin-key': adminKey() },
  })) as LogsPayload | null;

  if (!payload || payload.ok === false) return { visits: [], visitors: [], customers: [] };

  const visits = (Array.isArray(payload.visits) ? payload.visits : [])
    .map(toVisit)
    .filter((row): row is VisitRecord => row !== null)
    .sort(byNewest);

  const visitors = (Array.isArray(payload.visitors) ? payload.visitors : [])
    .map(toVisitor)
    .filter((row): row is VisitorSummary => row !== null)
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt));

  const customers = (Array.isArray(payload.customers) ? payload.customers : [])
    .map(toCustomer)
    .filter((row): row is CustomerRecord => row !== null)
    .sort(byNewest);

  return { visits, visitors, customers };
}
