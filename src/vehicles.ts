import { adminKey } from './auth';

/**
 * Mijoz kartalari: mashina raqami, mashina nomi, mijoz ismi va telefon raqami,
 * moy/antifriz almashtirilgan sanalar, filtrlar jadvali, izoh va rasmlar.
 * Ma'lumot D1 bazasidagi `vehicles` jadvalida saqlanadi, rasmlar esa
 * `/api/images/<id>` havolalari ko'rinishida (images jadvali).
 */

export type FilterChange = {
  name: string;
  at: string;
  next: string;
};

export type VehicleCard = {
  id: string;
  name: string;
  phone: string;
  plate: string;
  car: string;
  oilAt: string;
  oilKm: string;
  oilNext: string;
  antifreezeAt: string;
  antifreezeNext: string;
  filters: FilterChange[];
  note: string;
  photos: string[];
  createdAt: string;
  updatedAt: string;
};

/** Bo'sh karta: yangi mijoz kiritilganda to'ldiriladi. */
export function emptyVehicle(): VehicleCard {
  return {
    id: '',
    name: '',
    phone: '',
    plate: '',
    car: '',
    oilAt: '',
    oilKm: '',
    oilNext: '',
    antifreezeAt: '',
    antifreezeNext: '',
    filters: [],
    note: '',
    photos: [],
    createdAt: '',
    updatedAt: '',
  };
}

const TIMEOUT = 15000;
const IMAGE_REF = /^\/api\/images\/[a-z0-9]{16,64}$/;

const asText = (value: unknown): string => (typeof value === 'string' ? value : '');

function toFilter(row: unknown): FilterChange | null {
  if (!row || typeof row !== 'object') return null;
  const item = row as Record<string, unknown>;
  const filter = {
    name: asText(item.name),
    at: asText(item.at),
    next: asText(item.next),
  };
  return filter.name || filter.at || filter.next ? filter : null;
}

function toVehicle(row: unknown): VehicleCard | null {
  if (!row || typeof row !== 'object') return null;
  const item = row as Record<string, unknown>;
  const id = asText(item.id);
  if (!id) return null;
  const filters = (Array.isArray(item.filters) ? item.filters : [])
    .map(toFilter)
    .filter((filter): filter is FilterChange => filter !== null);
  const photos = (Array.isArray(item.photos) ? item.photos : [])
    .map(asText)
    .filter((src) => IMAGE_REF.test(src));

  return {
    id,
    name: asText(item.name),
    phone: asText(item.phone),
    plate: asText(item.plate),
    car: asText(item.car),
    oilAt: asText(item.oilAt),
    oilKm: asText(item.oilKm),
    oilNext: asText(item.oilNext),
    antifreezeAt: asText(item.antifreezeAt),
    antifreezeNext: asText(item.antifreezeNext),
    filters,
    note: asText(item.note),
    photos,
    createdAt: asText(item.createdAt),
    updatedAt: asText(item.updatedAt),
  };
}

async function send(path: string, init: RequestInit): Promise<Response> {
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

/** Admin uchun barcha mijoz kartalari (eng yangisi birinchi). */
export async function fetchVehicles(): Promise<VehicleCard[]> {
  try {
    const response = await send('/api/vehicles', {
      headers: { accept: 'application/json', 'x-admin-key': adminKey() },
      cache: 'no-store',
    });
    if (!response.ok) return [];
    const body = await readJson(response);
    const rows = Array.isArray(body?.vehicles) ? body.vehicles : [];
    return rows
      .map(toVehicle)
      .filter((row): row is VehicleCard => row !== null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

/** Yangi kartani yaratadi yoki mavjudini yangilaydi. */
export async function saveVehicle(input: VehicleCard): Promise<VehicleCard> {
  const response = await send('/api/vehicles', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-admin-key': adminKey() },
    body: JSON.stringify(input),
  });
  const body = await readJson(response);
  if (!response.ok || body?.ok === false) {
    throw new Error(
      asText(body?.error) || "Mijoz kartasini saqlab bo'lmadi. Qayta urinib ko'ring.",
    );
  }
  const saved = toVehicle(body?.vehicle);
  if (!saved) throw new Error("Serverdan noto'g'ri javob keldi.");
  return saved;
}

/** Kartani va uning rasmlarini o'chiradi. */
export async function deleteVehicle(id: string): Promise<void> {
  const response = await send(`/api/vehicles/${id}`, {
    method: 'DELETE',
    headers: { 'x-admin-key': adminKey() },
  });
  if (!response.ok) {
    const body = await readJson(response);
    throw new Error(asText(body?.error) || "Mijoz kartasini o'chirib bo'lmadi.");
  }
}
