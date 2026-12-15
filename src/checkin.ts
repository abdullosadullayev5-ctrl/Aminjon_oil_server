/**
 * Saytga kirishdan oldin mijoz o'zi haqida qisqa ma'lumot qoldiradi:
 * ismi, mashina raqami, mashina nomi va (ixtiyoriy) telefon raqami.
 * Ma'lumot D1 dagi `vehicles` (mijoz kartalari) jadvaliga tushadi, shuning
 * uchun admin panelning «Mijozlar» bo'limida darhol ko'rinadi.
 */

import { apiFetch } from './api';

export type CustomerEntry = {
  name: string;
  plate: string;
  car: string;
  phone: string;
  at: string;
};

const KEY = 'aminjon-oil-servis:entry';

const asText = (value: unknown): string => (typeof value === 'string' ? value : '');

/** Brauzerda saqlangan kirish ma'lumoti (keyingi tashriflarda forma chiqmaydi). */
export function loadEntry(): CustomerEntry | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const entry = {
      name: asText(parsed?.name),
      plate: asText(parsed?.plate),
      car: asText(parsed?.car),
      phone: asText(parsed?.phone),
      at: asText(parsed?.at),
    };
    /* Maydonlar ixtiyoriy: bo'sh qoldirilgan kirish ham eslab qolinadi. */
    return entry.at || entry.name || entry.plate || entry.car || entry.phone ? entry : null;
  } catch {
    return null;
  }
}

export function saveEntry(entry: CustomerEntry): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(entry));
  } catch {
    /* saqlanmasa ham sayt ochiladi */
  }
}

/**
 * Serverni tekshiradi va mijoz kartasini yaratadi/yangilaydi.
 * Internet uzilgan bo'lsa, mijozni saytga kiritadi (karta keyin admin
 * tomonidan kiritiladi) — sayt hech qachon formada qotib qolmasligi kerak.
 */
export async function checkIn(input: {
  name: string;
  plate: string;
  car: string;
  phone: string;
}): Promise<CustomerEntry> {
  const entry: CustomerEntry = { ...input, at: new Date().toISOString() };

  let response: Response;
  try {
    response = await apiFetch('/api/checkin', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    return entry;
  }

  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return entry;
  if (!response.ok || body?.ok === false) {
    throw new Error(asText(body?.error) || "Ma'lumotni saqlab bo'lmadi.");
  }
  return entry;
}
