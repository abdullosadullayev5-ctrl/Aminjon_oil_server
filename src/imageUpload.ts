import { adminKey } from './auth';

/**
 * Rasmlar serverga (D1 bazasidagi `images` jadvaliga) yuklanadi va katalogda
 * faqat havola saqlanadi. Shu tufayli rasmlar soni cheklanmaydi, sahifa tez
 * ochiladi va kattalashtirilganda rasm sifatli ko'rinadi.
 *
 * Telefon rasmlari katta bo'ladi (3–15 MB, 12 MP), shuning uchun rasm fayl
 * xotirasiga to'liq o'qilmaydi: brauzer obyekt havolasi orqali ochiladi,
 * keyin bir necha bosqichda kichraytirilib siqiladi.
 */

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const UPLOAD_LIMIT = 1_100_000;

/** Telefonda ba'zi brauzerlar fayl turini bo'sh beradi — nom bo'yicha ham tekshiramiz. */
const IMAGE_NAME = /\.(jpe?g|png|webp|gif|bmp|hei[cf]|avif)$/i;
/** Server to'g'ridan-to'g'ri qabul qiladigan turlar (siqish ishlamagan holat uchun). */
const RAW_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

/** Kattalashtirish uchun yetarli, lekin bazaga sig'adigan bosqichlar. */
const STEPS: [number, number][] = [
  [1600, 0.82],
  [1500, 0.76],
  [1400, 0.7],
  [1280, 0.64],
  [1200, 0.6],
  [1080, 0.56],
  [960, 0.5],
  [880, 0.46],
  [800, 0.42],
  [720, 0.4],
  [640, 0.35],
  [560, 0.32],
  [480, 0.3],
  [400, 0.28],
];

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_NAME.test(file.name || '');
}

/** Rasmni obyekt havolasi orqali ochadi (data URL kabi xotirani to'ldirmaydi). */
function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      /* Katta telefon rasmlarini dekodlash tugashini kutamiz — aks holda
         canvasga chizishda xato yoki bo'sh blob chiqishi mumkin. */
      if (typeof image.decode === 'function') {
        image
          .decode()
          .then(() => resolve(image))
          .catch(() => resolve(image));
      } else {
        resolve(image);
      }
    };
    image.onerror = () =>
      reject(new Error("Bu rasmni brauzer ochmadi. Telefonda JPG yoki PNG rasm tanlang."));
    image.src = url;
  }).finally(() => {
    /* Rasm allaqachon dekodlangan, havolani bo'shatish mumkin. */
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

function drawJpeg(
  image: HTMLImageElement,
  maxSide: number,
  quality: number,
): Promise<Blob> {
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  const scale = Math.min(1, maxSide / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error("Rasmni tayyorlab bo'lmadi."));

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  return canvasToJpeg(canvas, quality);
}

/** Eski brauzerlarda `canvas.toBlob` bo'lmasligi mumkin — dataURL zaxirasi ishlatiladi. */
function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Rasmni siqib bo'lmadi."))),
        'image/jpeg',
        quality,
      );
      return;
    }

    try {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const base64 = dataUrl.split(',')[1] ?? '';
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      resolve(new Blob([bytes], { type: 'image/jpeg' }));
    } catch {
      reject(new Error("Rasmni siqib bo'lmadi."));
    }
  });
}

/** Yuklashda serverning haqiqiy javobi saqlanadi — xatoni tushunish oson bo'lsin. */
class UploadError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'UploadError';
    this.status = status;
  }
}

async function sendImage(blob: Blob): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 60000);

  try {
    const response = await fetch('/api/images', {
      method: 'POST',
      headers: {
        'content-type': blob.type || 'image/jpeg',
        'x-admin-key': adminKey(),
      },
      body: blob,
      signal: controller.signal,
    });
    let body: { ok?: boolean; url?: string; error?: string } | null = null;
    try {
      body = JSON.parse(await response.text()) as { ok?: boolean; url?: string; error?: string };
    } catch {
      body = null;
    }
    if (!response.ok || !body?.url) {
      const fallback =
        response.status >= 500
          ? `Server vaqtincha javob bermadi (${response.status}). Qayta urinib ko'ring.`
          : `Rasmni serverga yuklab bo'lmadi (${response.status}). Qayta urinib ko'ring.`;
      throw new UploadError(body?.error || fallback, response.status);
    }
    return body.url;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error("Rasm yuklash juda sekin — internetni tekshirib qayta urinib ko'ring.");
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Tanlangan rasmni kattalashtirishga yaroqli o'lchamda serverga yuklaydi. */
export async function uploadImage(file: File): Promise<string> {
  if (!isImageFile(file)) {
    throw new Error("Faqat rasm tanlang — telefonda galereya yoki kameradan oling.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Rasm juda katta — 25 MB dan kichik rasm tanlang.');
  }

  let blob: Blob | null = null;

  try {
    const image = await loadImage(file);
    for (const [side, quality] of STEPS) {
      blob = await drawJpeg(image, side, quality);
      if (blob.size <= UPLOAD_LIMIT) break;
    }
  } catch {
    blob = null;
  }

  if (!blob || blob.size > UPLOAD_LIMIT) {
    /* Brauzer ochmagan format (masalan HEIC) yoki juda katta rasm: faylning
       o'zini yuboramiz, agar server shu turni qabul qilsa. */
    const rawOk = RAW_TYPES.has((file.type || '').toLowerCase()) && file.size <= UPLOAD_LIMIT;
    if (!rawOk) {
      if (!blob) {
        throw new Error("Bu rasmni brauzer ochmadi. Telefonda JPG yoki PNG rasm tanlang.");
      }
      throw new Error("Rasm juda katta — boshqa rasm tanlang.");
    }
    blob = file;
  }

  try {
    return await sendImage(blob);
  } catch (error) {
    /* Telefonda internet uzilishi yoki serverning bir martalik xatosi bo'lishi mumkin. */
    const retryable =
      error instanceof TypeError || (error instanceof UploadError && error.status >= 500);
    if (retryable) {
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
      return await sendImage(blob);
    }
    throw error;
  }
}

/** Serverdagi rasmni o'chiradi (faqat yuklangan rasmlar uchun). */
export async function deleteImage(src: string): Promise<void> {
  if (!src.startsWith('/api/images/')) return;
  try {
    await fetch(src, { method: 'DELETE', headers: { 'x-admin-key': adminKey() } });
  } catch {
    /* rasm o'chmasa ham katalogdan olib tashlanadi */
  }
}
