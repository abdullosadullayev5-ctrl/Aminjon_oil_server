import { adminKey } from './auth';
import { apiFetch } from './api';

/**
 * Rasmlar serverga (D1 bazasidagi `images` jadvaliga) yuklanadi va katalogda
 * faqat havola saqlanadi. Shu tufayli rasmlar soni cheklanmaydi, sahifa tez
 * ochiladi va kattalashtirilganda rasm sifatli ko'rinadi.
 *
 * Telefon rasmlari katta bo'ladi (3–15 MB, 12–108 MP), shuning uchun rasm fayl
 * xotirasiga to'liq o'qilmaydi: brauzer uni 1600 px gacha kichraytirib
 * dekodlaydi, keyin bir necha bosqichda siqiladi.
 */

const MAX_FILE_BYTES = 60 * 1024 * 1024;
const UPLOAD_LIMIT = 1_000_000;
const RAW_PASSTHROUGH_LIMIT = 450_000;
const SEND_TIMEOUT = 90_000;

/** Telefonda ba'zi brauzerlar fayl turini bo'sh yoki `image/jpg` beradi — nom bo'yicha ham tekshiramiz. */
const IMAGE_NAME = /\.(jpe?g|png|webp|gif|bmp|hei[cf]|avif)$/i;
/** Server to'g'ridan-to'g'ri qabul qiladigan turlar (siqish ishlamagan holat uchun). */
const RAW_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);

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
  [320, 0.26],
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
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("Bu rasmni brauzer ochmadi. Telefonda JPG yoki PNG rasm tanlang."));
    image.src = url;
  }).finally(() => {
    /* Rasm allaqachon dekodlangan, havolani bo'shatish mumkin. */
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

type Decoded = {
  source: CanvasImageSource;
  width: number;
  height: number;
  release?: () => void;
};

/**
 * Rasmni dekodlaydi. Eng ishonchli usul — `createImageBitmap`: u katta
 * telefon rasmlarini darhol 1600 px gacha kichraytirib ochadi va xotirani
 * to'ldirmaydi. Ishlamasa oddiy `<img>` usuli ishlatiladi.
 */
async function decodeImage(file: File): Promise<Decoded | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, {
        resizeWidth: 1600,
        resizeQuality: 'high',
        imageOrientation: 'from-image',
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      /* ba'zi brauzerlar kichraytirish parametrini qo'llamaydi — oddiy usul */
    }
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      /* keyingi usul */
    }
  }

  try {
    const image = await loadImage(file);
    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
    };
  } catch {
    return null;
  }
}

function drawJpeg(decoded: Decoded, maxSide: number, quality: number): Promise<Blob> {
  const naturalWidth = decoded.width;
  const naturalHeight = decoded.height;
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
  context.drawImage(decoded.source, 0, 0, width, height);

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
  try {
    const response = await apiFetch(
      '/api/images',
      {
        method: 'POST',
        headers: {
          'content-type': blob.type || 'image/jpeg',
          'x-admin-key': adminKey(),
        },
        body: blob,
      },
      SEND_TIMEOUT,
    );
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
  }
}

/** Tarmoq uzilishi yoki serverning bir martalik xatosida bir marta qayta urinadi. */
async function sendWithRetry(blob: Blob): Promise<string> {
  try {
    return await sendImage(blob);
  } catch (error) {
    const retryable =
      error instanceof TypeError || (error instanceof UploadError && error.status >= 500);
    if (retryable) {
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
      return await sendImage(blob);
    }
    throw error;
  }
}

/** Tanlangan rasmni kattalashtirishga yaroqli o'lchamda serverga yuklaydi. */
export async function uploadImage(file: File): Promise<string> {
  if (!isImageFile(file)) {
    throw new Error("Faqat rasm tanlang — telefonda galereya yoki kameradan oling.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Rasm juda katta — 60 MB dan kichik rasm tanlang.');
  }

  const rawType = (file.type || '').toLowerCase();
  const canSendRaw = RAW_TYPES.has(rawType);

  /* Kichik JPG/PNG allaqachon bazaga sig'adi — qayta siqmasdan yuboramiz. */
  if (canSendRaw && file.size <= RAW_PASSTHROUGH_LIMIT) {
    return sendWithRetry(file);
  }

  const decoded = await decodeImage(file);
  let blob: Blob | null = null;

  if (decoded) {
    try {
      for (const [side, quality] of STEPS) {
        blob = await drawJpeg(decoded, side, quality);
        if (blob.size <= UPLOAD_LIMIT) break;
      }
    } catch {
      blob = null;
    } finally {
      decoded.release?.();
    }
  }

  if (!blob || blob.size > UPLOAD_LIMIT) {
    /* Brauzer ochmagan format (masalan HEIC) yoki juda katta rasm: faylning
       o'zini yuboramiz, agar server shu turni qabul qilsa. */
    const rawOk = canSendRaw && file.size <= UPLOAD_LIMIT;
    if (!rawOk) {
      if (!blob) {
        throw new Error(
          "Bu rasmni brauzer ochmadi (masalan, HEIC format). Telefonda JPG yoki PNG rasm tanlang yoki kameradan qayta suratga oling.",
        );
      }
      throw new Error("Rasmni siqib bo'lmadi — boshqa rasm tanlang yoki qayta urinib ko'ring.");
    }
    blob = file;
  }

  return sendWithRetry(blob);
}

/** Serverdagi rasmni o'chiradi (faqat yuklangan rasmlar uchun). */
export async function deleteImage(src: string): Promise<void> {
  if (!src.startsWith('/api/images/')) return;
  try {
    await apiFetch(
      src,
      { method: 'DELETE', headers: { 'x-admin-key': adminKey() } },
      15_000,
    );
  } catch {
    /* rasm o'chmasa ham katalogdan olib tashlanadi */
  }
}
