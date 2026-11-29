export const PHONE = '+998 91 241 94 68';
export const PHONE_HREF = 'tel:+998912419468';
/** Buyurtma va onlayn yozilish xabarlari shu raqamning Telegram akkauntiga boradi. */
export const TELEGRAM_PHONE = '+998912419468';
export const TELEGRAM_URL = `https://t.me/${TELEGRAM_PHONE}`;
export const INSTAGRAM_URL = 'https://www.instagram.com/aminjon_oil_servis/';
export const ADDRESS = 'Buxoro sh., mashina bozori';
export const WORK_HOURS = 'Har kuni: 08:00 – 20:00';
export const YANDEX_URL =
  'https://yandex.uz/maps/org/b_a_m_m_oil_servis_aminjon/60665611988/?ll=64.456974%2C39.746407&z=14';
export const REVIEWS_URL =
  'https://yandex.uz/maps/org/b_a_m_m_oil_servis_aminjon/60665611988/?tab=reviews';

export const formatPrice = (value: number, currency = "so'm"): string =>
  `${value.toLocaleString('ru-RU').replace(/\u00A0|\u202F/g, ' ')} ${currency}`;

/** Telegramda xabar maydoni tayyor matn bilan ochiladi (chatni tanlab «Yuborish» bosiladi). */
export const orderLink = (text: string): string =>
  `https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(text)}`;

export const CATEGORIES = [
  { id: 'oil', key: 'cat.oil', icon: 'droplet' },
  { id: 'filter', key: 'cat.filter', icon: 'filter' },
  { id: 'chemistry', key: 'cat.chem', icon: 'flask' },
  { id: 'other', key: 'cat.other', icon: 'box' },
] as const;
