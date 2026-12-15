import { apiFetch } from './api';
import { adminKey } from './auth';

/** Moy almashtirish muddati yaqinlashgan mijoz va eslatma holati. */
export type ReminderRow = {
  id: string;
  name: string;
  phone: string;
  plate: string;
  car: string;
  oilNext: string;
  daysLeft: number;
  lastSentAt: string;
  recentlySent: boolean;
};

export type ReminderResult = {
  reminders: ReminderRow[];
  smsConfigured: boolean;
  sent: number;
  failed: number;
  skipped: number;
  errors: string[];
  auto: boolean;
};

const EMPTY: ReminderResult = {
  reminders: [],
  smsConfigured: false,
  sent: 0,
  failed: 0,
  skipped: 0,
  errors: [],
  auto: false,
};

const asText = (value: unknown): string => (typeof value === 'string' ? value : '');
const asNumber = (value: unknown): number => (typeof value === 'number' ? value : 0);

function parse(body: Record<string, unknown> | null): ReminderResult {
  if (!body) return EMPTY;
  const rows = Array.isArray(body.reminders) ? body.reminders : [];
  return {
    reminders: rows.map((row) => {
      const item = (row ?? {}) as Record<string, unknown>;
      return {
        id: asText(item.id),
        name: asText(item.name),
        phone: asText(item.phone),
        plate: asText(item.plate),
        car: asText(item.car),
        oilNext: asText(item.oilNext),
        daysLeft: asNumber(item.daysLeft),
        lastSentAt: asText(item.lastSentAt),
        recentlySent: item.recentlySent === true,
      };
    }),
    smsConfigured: body.smsConfigured === true,
    sent: asNumber(body.sent),
    failed: asNumber(body.failed),
    skipped: asNumber(body.skipped),
    errors: (Array.isArray(body.errors) ? body.errors : []).map(asText).filter(Boolean),
    auto: body.auto === true,
  };
}

async function call(method: 'GET' | 'POST'): Promise<ReminderResult> {
  const response = await apiFetch('/api/reminders', {
    method,
    headers: { accept: 'application/json', 'x-admin-key': adminKey() },
    cache: 'no-store',
  });
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    throw new Error(asText(body?.error) || "Eslatmalarni olib bo'lmadi.");
  }
  return parse(body);
}

/**
 * Ro'yxatni oladi. Kuniga bir marta server eslatmalarni o'zi yuboradi
 * (SMS provayderi sozlangan bo'lsa), shuning uchun `sent` noldan katta bo'lishi mumkin.
 */
export function fetchReminders(): Promise<ReminderResult> {
  return call('GET');
}

/** Qo'lda yuborish — takroriy eslatma 14 kun ichida yuborilmaydi. */
export function sendReminders(): Promise<ReminderResult> {
  return call('POST');
}
