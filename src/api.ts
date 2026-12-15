/**
 * Server API chaqiruvi. Sayt worker bilan birga ochilsa, so'rov o'sha manzilga
 * ketadi. Sayt server API'siz joyda (masalan, Firebase Hosting yoki lokal
 * `npm run dev`) ochilsa, `/api/...` JSON qaytarmaydi — so'rov asosiy
 * serverga qayta yuboriladi.
 */

export const FALLBACK_API_ORIGIN = 'https://aminjon-oil-servis-6ddxrx.freebuff.site';

const API_TIMEOUT = 12000;

const isJson = (response: Response): boolean =>
  (response.headers.get('content-type') ?? '').toLowerCase().includes('application/json');

async function attempt(url: string, init: RequestInit, timeout: number): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

/** `/api/...` so'rovini yuboradi; javob JSON bo'lmasa, asosiy serverda urinadi. */
export async function apiFetch(
  path: string,
  init: RequestInit = {},
  timeout = API_TIMEOUT,
): Promise<Response> {
  try {
    const local = await attempt(path, init, timeout);
    if (isJson(local)) return local;
  } catch {
    /* tarmoq xatosi — asosiy serverda qayta urinamiz */
  }
  return attempt(`${FALLBACK_API_ORIGIN}${path}`, init, timeout);
}
