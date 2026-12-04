import { get, onValue, ref, set } from 'firebase/database';
import { adminKey } from './auth';
import { db } from './firebase';

export type CatalogKind = 'oil' | 'filter' | 'antifreeze';

export type CatalogItem = {
  id: string;
  kind: CatalogKind;
  name: string;
  spec: string;
  price: number;
  image?: string;
  badge?: string;
};

export type CarRecord = {
  id: string;
  label: string;
  note: string;
  image: string;
  price: number;
};

export type ServiceRecord = {
  id: string;
  name: string;
  price: number;
};

export type PromoRecord = {
  id: string;
  badge: string;
  title: string;
  text: string;
  active: boolean;
};

export type SiteData = {
  products: CatalogItem[];
  cars: CarRecord[];
  services: ServiceRecord[];
  promos: PromoRecord[];
  gallery: string[];
};

export const DEFAULT_DATA: SiteData = {
  products: [
    {
      id: 'oil-shell',
      kind: 'oil',
      name: 'Shell Helix Ultra',
      spec: "5W-40 · To'liq sintetik · 4 L",
      price: 730000,
      image: '/images/oil-shell.jpg',
      badge: 'TOP',
    },
    {
      id: 'oil-mobil',
      kind: 'oil',
      name: 'Mobil 1',
      spec: '5W-30 · Sintetik · 4 L',
      price: 750000,
      image: '/images/oil-mobil.jpg',
    },
    {
      id: 'oil-castrol',
      kind: 'oil',
      name: 'Castrol Magnatec',
      spec: '10W-40 · Yarim sintetik · 4 L',
      price: 700000,
      image: '/images/oil-castrol.jpg',
    },
    {
      id: 'filter-mann',
      kind: 'filter',
      name: 'Mann Filter W 610/6',
      spec: "Yog' filtri · Chevrolet",
      price: 120000,
    },
    { id: 'filter-air', kind: 'filter', name: 'Havo filtri', spec: 'Panel tipi · universal', price: 90000 },
    { id: 'filter-cabin', kind: 'filter', name: 'Salon filtri', spec: 'Ugol filtri', price: 110000 },
    {
      id: 'antifreeze-a40',
      kind: 'antifreeze',
      name: 'Antifriz A-40',
      spec: "Qizil · 5 L · −40 °C",
      price: 85000,
    },
    {
      id: 'antifreeze-g12',
      kind: 'antifreeze',
      name: 'Antifriz G12',
      spec: "Yashil · 5 L · −40 °C",
      price: 115000,
    },
    {
      id: 'antifreeze-g12plus',
      kind: 'antifreeze',
      name: 'Antifriz G12+',
      spec: "Pushti · 4 L · −40 °C",
      price: 105000,
      badge: 'YANGI',
    },
  ],
  cars: [
    {
      id: 'chevrolet',
      label: 'Chevrolet',
      note: 'Cobalt, Nexia 3, Gentra, Lacetti, Malibu, Spark, Tracker, Captiva, Equinox, Tahoe',
      image: '/images/car-sedan.jpg',
      price: 650000,
    },
    {
      id: 'ravon',
      label: 'Ravon',
      note: 'R2, R4, Nexia, Matiz',
      image: '/images/car-sedan.jpg',
      price: 650000,
    },
    {
      id: 'daewoo',
      label: 'Daewoo',
      note: 'Matiz, Nexia, Damas, Labo',
      image: '/images/car-minivan.jpg',
      price: 650000,
    },
    {
      id: 'lada',
      label: 'Lada',
      note: 'Granta, Vesta, Niva, Largus',
      image: '/images/car-sedan.jpg',
      price: 620000,
    },
    {
      id: 'mercedes',
      label: 'Mercedes-Benz',
      note: 'C, E, S klass, GLA, GLC, GLE, GLS, V-klass, Sprinter',
      image: '/images/car-suv.jpg',
      price: 1100000,
    },
    {
      id: 'bmw',
      label: 'BMW',
      note: '3, 4, 5, 7 seriya, X1, X3, X5, X6, X7, M',
      image: '/images/car-suv.jpg',
      price: 1100000,
    },
    {
      id: 'audi',
      label: 'Audi',
      note: 'A4, A6, A8, Q5, Q7, Q8, e-tron',
      image: '/images/car-crossover.jpg',
      price: 1050000,
    },
    {
      id: 'lexus',
      label: 'Lexus',
      note: 'ES, NX, RX, LX, GX',
      image: '/images/car-suv.jpg',
      price: 1150000,
    },
    {
      id: 'toyota',
      label: 'Toyota',
      note: 'Camry, Corolla, Land Cruiser 300, Prado, RAV4, Highlander',
      image: '/images/car-suv.jpg',
      price: 950000,
    },
    {
      id: 'kia',
      label: 'Kia',
      note: 'K5, K8, Seltos, Sportage, Sorento, Carnival',
      image: '/images/car-crossover.jpg',
      price: 800000,
    },
    {
      id: 'hyundai',
      label: 'Hyundai',
      note: 'Accent, Elantra, Sonata, Tucson, Santa Fe, Palisade',
      image: '/images/car-crossover.jpg',
      price: 800000,
    },
    {
      id: 'volkswagen',
      label: 'Volkswagen',
      note: 'Polo, Jetta, Passat, Tiguan, Touareg',
      image: '/images/car-sedan.jpg',
      price: 850000,
    },
    {
      id: 'skoda',
      label: 'Skoda',
      note: 'Octavia, Superb, Karoq, Kodiaq',
      image: '/images/car-sedan.jpg',
      price: 850000,
    },
    {
      id: 'uaz',
      label: 'UAZ',
      note: 'Hunter, Patriot, Profi',
      image: '/images/car-suv.jpg',
      price: 780000,
    },
    {
      id: 'chery',
      label: 'Chery',
      note: 'Arrizo 5, Tiggo 4, Tiggo 7 Pro, Tiggo 8 Pro',
      image: '/images/car-crossover.jpg',
      price: 780000,
    },
    {
      id: 'byd',
      label: 'BYD',
      note: 'Chazor, Song Plus, Han, Seal, Tang',
      image: '/images/car-crossover.jpg',
      price: 900000,
    },
    {
      id: 'haval',
      label: 'Haval',
      note: 'Jolion, Dargo, H6, H9',
      image: '/images/car-suv.jpg',
      price: 820000,
    },
    {
      id: 'changan',
      label: 'Changan',
      note: 'CS35 Plus, CS55 Plus, CS95, UNI-K',
      image: '/images/car-crossover.jpg',
      price: 800000,
    },
    {
      id: 'geely',
      label: 'Geely',
      note: 'Coolray, Atlas, Monjaro, Emgrand',
      image: '/images/car-crossover.jpg',
      price: 800000,
    },
    {
      id: 'exeed',
      label: 'Exeed',
      note: 'LX, TXL, VX',
      image: '/images/car-suv.jpg',
      price: 950000,
    },
    {
      id: 'jac',
      label: 'JAC',
      note: 'S3, S5, T6, T8',
      image: '/images/car-crossover.jpg',
      price: 780000,
    },
    {
      id: 'faw',
      label: 'FAW',
      note: 'Besturn B30, Besturn X40, R7',
      image: '/images/car-crossover.jpg',
      price: 780000,
    },
    {
      id: 'renault',
      label: 'Renault',
      note: 'Logan, Sandero, Duster, Arkana',
      image: '/images/car-sedan.jpg',
      price: 700000,
    },
    {
      id: 'nissan',
      label: 'Nissan',
      note: 'Almera, Qashqai, X-Trail, Patrol',
      image: '/images/car-suv.jpg',
      price: 850000,
    },
    {
      id: 'mazda',
      label: 'Mazda',
      note: 'Mazda 3, Mazda 6, CX-5, CX-9',
      image: '/images/car-sedan.jpg',
      price: 850000,
    },
    {
      id: 'mitsubishi',
      label: 'Mitsubishi',
      note: 'Lancer, ASX, Outlander, Pajero',
      image: '/images/car-suv.jpg',
      price: 850000,
    },
    {
      id: 'honda',
      label: 'Honda',
      note: 'Civic, Accord, CR-V, Pilot',
      image: '/images/car-sedan.jpg',
      price: 850000,
    },
    {
      id: 'ford',
      label: 'Ford',
      note: 'Focus, Mondeo, Kuga, Explorer',
      image: '/images/car-suv.jpg',
      price: 850000,
    },
    {
      id: 'tesla',
      label: 'Tesla',
      note: 'Model 3, Model Y, Model S, Model X',
      image: '/images/car-sedan.jpg',
      price: 1100000,
    },
    {
      id: 'isuzu',
      label: 'Isuzu',
      note: 'D-Max, NQR, NPR (yuk mashinasi)',
      image: '/images/car-truck.jpg',
      price: 1300000,
    },
    {
      id: 'kamaz',
      label: 'KamAZ',
      note: '43253, 65115, 5490 (yuk mashinasi)',
      image: '/images/car-truck.jpg',
      price: 1400000,
    },
    {
      id: 'man',
      label: 'MAN',
      note: 'TGL, TGM, TGX (yuk mashinasi)',
      image: '/images/car-truck.jpg',
      price: 1500000,
    },
    {
      id: 'volvo-truck',
      label: 'Volvo',
      note: 'FH, FM, FMX (yuk mashinasi)',
      image: '/images/car-truck.jpg',
      price: 1500000,
    },
    {
      id: 'scania',
      label: 'Scania',
      note: 'P, G, R, S seriya (yuk mashinasi)',
      image: '/images/car-truck.jpg',
      price: 1500000,
    },
  ],
  services: [
    { id: 'oil', name: 'Moy almashtirish', price: 100000 },
    { id: 'oil-filter', name: 'Moy filtri almashtirish', price: 70000 },
    { id: 'air-filter', name: 'Havo filtri almashtirish', price: 50000 },
    { id: 'cabin-filter', name: 'Salon filtri almashtirish', price: 50000 },
    { id: 'diagnostics', name: 'Diagnostika', price: 80000 },
    { id: 'to', name: 'Texnik xizmat (TO)', price: 250000 },
    { id: 'brakes', name: 'Tormoz tizimi', price: 150000 },
  ],
  promos: [
    {
      id: 'promo-summer',
      badge: '−20%',
      title: 'Yozgi aksiya! Moy almashtirishda moy filtriga −20% chegirma',
      text: "Har qanday rusumdagi moyga filtr bepul o'rnatib beriladi. Aksiya cheklangan muddatga amal qiladi.",
      active: true,
    },
    {
      id: 'promo-side',
      badge: '−15%',
      title: 'Moy va filtrga −15% chegirma',
      text: "Birgalikda sotib olingan moy va filtrga doimiy chegirma.",
      active: true,
    },
  ],
  gallery: [],
};

const STORAGE_KEY = 'aminjon-oil-servis:data:v3';
const LEGACY_KEY = 'aminjon-oil-servis:catalog:v1';

const cloneDefaults = (): SiteData => JSON.parse(JSON.stringify(DEFAULT_DATA)) as SiteData;

/** Saqlangan yoki serverdan kelgan ma'lumotni to'liq shaklga keltiradi. */
export function normalizeData(parsed: Partial<SiteData> | null | undefined): SiteData | null {
  if (!parsed || !Array.isArray(parsed.products)) return null;
  const fallback = cloneDefaults();
  const saved = parsed.products;
  const products = saved.some((item) => item.kind === 'antifreeze')
    ? saved
    : [...saved, ...fallback.products.filter((item) => item.kind === 'antifreeze')];
  return {
    products,
    cars: Array.isArray(parsed.cars) ? parsed.cars : fallback.cars,
    services: Array.isArray(parsed.services) ? parsed.services : fallback.services,
    promos: Array.isArray(parsed.promos) ? parsed.promos : fallback.promos,
    gallery: Array.isArray(parsed.gallery) ? parsed.gallery : fallback.gallery,
  };
}

export function loadData(): SiteData {
  const fallback = cloneDefaults();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const legacy = window.localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        const products = JSON.parse(legacy);
        if (Array.isArray(products) && products.length > 0) {
          return { ...fallback, products };
        }
      }
      return fallback;
    }
    return normalizeData(JSON.parse(raw) as Partial<SiteData>) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveData(data: SiteData): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    /* xotira to'lgan bo'lsa ham sayt ishlashda davom etadi */
    return false;
  }
}

const REMOTE_ENDPOINT = '/api/catalog';
const FIREBASE_PATH = 'catalog';
const FIREBASE_TIMEOUT = 8000;

export type RemoteState = 'loading' | 'saving' | 'synced' | 'empty' | 'offline';

/** Tarmoq osilib qolsa ham sayt kutib qolmasligi uchun vaqt chegarasi. */
function withTimeout<T>(task: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const id = window.setTimeout(() => resolve(null), ms);
    task.then(
      (value) => {
        window.clearTimeout(id);
        resolve(value);
      },
      () => {
        window.clearTimeout(id);
        resolve(null);
      },
    );
  });
}

/** Firebase Realtime Database'dagi umumiy katalog. */
async function fetchFirebaseData(): Promise<{ data: SiteData | null } | null> {
  try {
    const snapshot = await withTimeout(get(ref(db, FIREBASE_PATH)), FIREBASE_TIMEOUT);
    if (!snapshot || !snapshot.exists()) return null;
    const data = normalizeData(snapshot.val() as Partial<SiteData>);
    return data ? { data } : null;
  } catch {
    return null;
  }
}

async function pushFirebaseData(data: SiteData): Promise<boolean> {
  try {
    /* Firebase `undefined` qiymatni qabul qilmaydi (masalan, rasm tanlanmagan). */
    const clean = JSON.parse(JSON.stringify(data)) as SiteData;
    const written = await withTimeout(
      set(ref(db, FIREBASE_PATH), clean).then(() => true),
      FIREBASE_TIMEOUT,
    );
    return written === true;
  } catch {
    return false;
  }
}

async function fetchApiData(): Promise<{ data: SiteData | null } | null> {
  try {
    const response = await fetch(REMOTE_ENDPOINT, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { data?: Partial<SiteData> | null };
    return { data: normalizeData(body.data) };
  } catch {
    return null;
  }
}

async function pushApiData(data: SiteData): Promise<boolean> {
  try {
    const response = await fetch(REMOTE_ENDPOINT, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-admin-key': adminKey() },
      body: JSON.stringify({ data }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Umumiy katalogni oladi: avval Firebase, u ishlamasa server zaxirasi.
 * null — hech qaysi manba javob bermadi.
 */
export async function fetchRemoteData(): Promise<{ data: SiteData | null } | null> {
  return (await fetchFirebaseData()) ?? (await fetchApiData());
}

/** Admin o'zgarishlarini umumiy bazaga yozadi — shundan keyin hammaga ko'rinadi. */
export async function pushRemoteData(data: SiteData): Promise<boolean> {
  const [firebaseOk, apiOk] = await Promise.all([pushFirebaseData(data), pushApiData(data)]);
  return firebaseOk || apiOk;
}

/**
 * Firebase'dagi katalogni jonli kuzatadi: admin bir qurilmada saqlasa,
 * boshqa ochiq qurilmalarda ham darhol yangilanadi.
 */
export function subscribeRemoteData(onData: (data: SiteData) => void): () => void {
  return onValue(
    ref(db, FIREBASE_PATH),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const data = normalizeData(snapshot.val() as Partial<SiteData>);
      if (data) onData(data);
    },
    () => {
      /* ruxsat yo'q yoki tarmoq uzildi — sayt oxirgi ma'lumot bilan ishlaydi */
    },
  );
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
