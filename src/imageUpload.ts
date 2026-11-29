const MAX_SIDE = 720;
const QUALITY = 0.62;
const MAX_FILE_BYTES = 12 * 1024 * 1024;

function toDataUrl(file: File): Promise<string> {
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
    image.onerror = () => reject(new Error("Rasmni ochib bo'lmadi. Boshqa fayl tanlang."));
    image.src = src;
  });
}

/**
 * Kompyuterdan tanlangan rasmni o'qiydi va brauzer xotirasiga (localStorage)
 * sig'ishi uchun kichraytirib, siqilgan ma'lumot havolasiga aylantiradi.
 */
export async function readImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Faqat rasm faylini tanlang (JPG, PNG, WebP).');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Rasm juda katta — 12 MB dan kichik fayl tanlang.');
  }

  const original = await toDataUrl(file);
  const image = await loadImage(original);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return original;

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  const compressed = canvas.toDataURL('image/jpeg', QUALITY);
  return compressed.length < original.length ? compressed : original;
}
