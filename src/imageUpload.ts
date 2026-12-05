import { adminKey } from './auth';

/**
 * Rasmlar serverga (D1 bazasidagi `images` jadvaliga) yuklanadi va katalogda
 * faqat havola saqlanadi. Shu tufayli rasmlar soni cheklanmaydi, sahifa tez
 * ochiladi va kattalashtirilganda rasm sifatli ko'rinadi.
 */

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const UPLOAD_LIMIT = 1_100_000;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Faylni o'qib bo'lmadi."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("Rasmni ochib bo'lmadi. JPG yoki PNG fayl tanlang."));
    image.src = src;
  });
}

function drawJpeg(image: HTMLImageElement, maxSide: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error("Rasmni tayyorlab bo'lmadi."));

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Rasmni siqib bo'lmadi."))),
      'image/jpeg',
      quality,
    );
  });
}

/** Tanlangan rasmni kattalashtirishga yaroqli o'lchamda serverga yuklaydi. */
export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Faqat rasm faylini tanlang (JPG, PNG, WebP).');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Rasm juda katta — 25 MB dan kichik fayl tanlang.');
  }

  const dataUrl = await readAsDataUrl(file);
  const image = await loadImage(dataUrl);

  let blob = await drawJpeg(image, 1600, 0.82);
  if (blob.size > UPLOAD_LIMIT) blob = await drawJpeg(image, 1400, 0.7);
  if (blob.size > UPLOAD_LIMIT) blob = await drawJpeg(image, 1200, 0.62);
  if (blob.size > UPLOAD_LIMIT) throw new Error("Rasm juda katta — boshqa rasm tanlang.");

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch('/api/images', {
      method: 'POST',
      headers: { 'content-type': 'image/jpeg', 'x-admin-key': adminKey() },
      body: blob,
      signal: controller.signal,
    });
    const body = (await response.json().catch(() => null)) as
      | { ok?: boolean; url?: string; error?: string }
      | null;
    if (!response.ok || !body?.url) {
      throw new Error(body?.error || "Rasmni serverga yuklab bo'lmadi. Qayta urinib ko'ring.");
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

/** Serverdagi rasmni o'chiradi (faqat yuklangan rasmlar uchun). */
export async function deleteImage(src: string): Promise<void> {
  if (!src.startsWith('/api/images/')) return;
  try {
    await fetch(src, { method: 'DELETE', headers: { 'x-admin-key': adminKey() } });
  } catch {
    /* rasm o'chmasa ham katalogdan olib tashlanadi */
  }
}
