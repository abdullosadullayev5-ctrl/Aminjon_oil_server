import { orderLink, PHONE } from './data';

const TOKEN = (import.meta.env.VITE_TELEGRAM_BOT_TOKEN ?? '').trim();
const CHAT_ID = (import.meta.env.VITE_TELEGRAM_CHAT_ID ?? '').trim();
const USERNAME = (import.meta.env.VITE_TELEGRAM_USERNAME ?? '').trim().replace(/^@/, '');

/**
 * Buyurtmalar qabul qilinadigan raqam: +998 91 241 94 68.
 * Bot sozlanmagan bo'lsa xabar shu raqamning Telegram chati ochilib, matn nusxalanadi.
 */
export const ORDER_PHONE = PHONE;

/** Bot token va chat_id .env da bo'lsa, buyurtma to'g'ridan-to'g'ri Telegramga yuboriladi. */
export const TELEGRAM_BOT_READY = Boolean(TOKEN && CHAT_ID);

/**
 * Telegram havolasi: matn o'zi yozib qo'yiladi, foydalanuvchi faqat chatni tanlab «Yuborish» bosadi.
 */
export const orderTelegramLink = (text: string): string => {
  if (USERNAME) return `https://t.me/${USERNAME}?text=${encodeURIComponent(text)}`;
  return orderLink(text);
};

const copyText = async (text: string): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    /* nusxalash imkoni bo'lmasa ham xabar oynasi ochiladi */
  }
};

export type SendResult = 'sent' | 'opened' | 'error';

export async function sendOrderToTelegram(text: string): Promise<SendResult> {
  if (TELEGRAM_BOT_READY) {
    try {
      const response = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: CHAT_ID, text, disable_web_page_preview: true }),
      });
      if (response.ok) return 'sent';
    } catch {
      /* bot javob bermasa — pastdagi havola bilan ochamiz */
    }
  }

  const opened = window.open(orderTelegramLink(text), '_blank', 'noopener,noreferrer');
  await copyText(text);
  return opened ? 'opened' : 'error';
}
