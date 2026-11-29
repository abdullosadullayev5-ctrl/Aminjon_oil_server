/**
 * AgentMail — agentning o'z pochta qutisi.
 *
 * Sayt Vite + React bilan faqat brauzerda ishlaydi, shuning uchun API key va
 * webhook siri shu Node qismida qoladi va brauzerga chiqmaydi.
 *
 *   AGENTMAIL_API_KEY        — console.agentmail.to dan olinadigan api key
 *   AGENTMAIL_WEBHOOK_SECRET — webhook yaratilganda beriladigan whsec_... sir
 *
 * Ishga tushirish: `npm run agentmail` (webhook server) yoki
 * `npm run agentmail:demo` (bitta test xat).
 */
import dotenv from 'dotenv';
import { AgentMailClient } from 'agentmail';
import { Webhook } from 'svix';

dotenv.config({ quiet: true });

/** Qutining manzili va aloqa ma'lumotlari src/data.ts dagi qiymatlar bilan bir xil. */
export const INBOX_USERNAME = 'aminjon-oil-servis';
export const INBOX_DISPLAY_NAME = 'Aminjon Oil Servis';
export const ORDER_PHONE = '+998 91 241 94 68';
export const WORK_HOURS = 'Har kuni: 08:00 - 20:00';
export const WEBHOOK_PATH = '/webhooks/agentmail';

export const readApiKey = () => (process.env.AGENTMAIL_API_KEY ?? '').trim();
export const readWebhookSecret = () => (process.env.AGENTMAIL_WEBHOOK_SECRET ?? '').trim();

/** Bo'sh kalit bilan SDK ni chaqirmaslik uchun oldindan tekshiramiz. */
export function createClient(apiKey = readApiKey()) {
  if (!apiKey) {
    throw new Error("AGENTMAIL_API_KEY bo'sh. .env fayliga AgentMail API key yozing.");
  }
  return new AgentMailClient({ apiKey });
}

/** AgentMail webhooklarni Svix orqali yuboradi — imzo shu obyekt bilan tekshiriladi. */
export function createVerifier(secret = readWebhookSecret()) {
  if (!secret) {
    throw new Error("AGENTMAIL_WEBHOOK_SECRET bo'sh. Webhook sirini .env fayliga yozing.");
  }
  return new Webhook(secret);
}

/**
 * Pochta qutisini oladi: hali bo'lmasa yaratadi, bo'lsa o'shanisini qaytaradi.
 * clientId takroriy so'rovda ikkinchi quti yaratmasligi uchun kerak.
 */
export async function ensureInbox(client, options = {}) {
  const username = options.username ?? INBOX_USERNAME;
  const displayName = options.displayName ?? INBOX_DISPLAY_NAME;
  const clientId = `${username}-inbox`;

  try {
    return await client.inboxes.create({ username, displayName, clientId });
  } catch (error) {
    const { inboxes } = await client.inboxes.list({ limit: 50 });
    const existing = inboxes.find(
      (inbox) => inbox.clientId === clientId || inbox.email.split('@')[0] === username,
    );
    if (existing) return existing;

    // username band bo'lsa — manzilni AgentMail o'zi tanlaydi.
    return client.inboxes.create({ displayName, clientId });
  }
}

/** Inbox nomidan xat yuboradi. */
export function sendEmail(client, inboxId, message) {
  return client.inboxes.messages.send(inboxId, message);
}

export function autoReplyText() {
  return [
    'Assalomu alaykum!',
    '',
    "Xabaringiz uchun rahmat — bu Aminjon Oil Servis agentining avto-javobi.",
    `Buyurtma, moy va filtrlar bo'yicha: ${ORDER_PHONE}`,
    `Ish vaqti: ${WORK_HOURS}`,
    'Manzil: Buxoro sh., mashina bozori',
    '',
    "Savolingizga tez orada javob beramiz.",
  ].join('\n');
}

const field = (object, camel, snake) => object?.[camel] ?? object?.[snake];

/**
 * message.received hodisasini qayta ishlaydi: kelgan xatni o'qib, shu thread
 * ichida o'zbekcha avto-javob yozadi. Hodisa imzosi tekshirilgandan keyin keladi.
 */
export async function handleInboundEmail(client, event, options = {}) {
  const type = event?.event_type ?? event?.type;
  if (type !== 'message.received') {
    return { handled: false, reason: `qo'llanmaydi: ${type ?? 'noma\'lum hodisa'}` };
  }

  const message = event?.message ?? event?.data?.message;
  if (!message) return { handled: false, reason: 'hodisada xabar yo\'q' };

  const inboxId = field(message, 'inboxId', 'inbox_id') ?? options.inboxId;
  const messageId = field(message, 'messageId', 'message_id');
  const from = field(message, 'from', 'from_');
  const subject = message.subject ?? '(mavzusiz)';

  if (!inboxId || !messageId) {
    return { handled: false, reason: 'inboxId yoki messageId topilmadi' };
  }
  if (options.ownEmail && String(from).includes(options.ownEmail)) {
    return { handled: false, reason: 'o\'zimiz yuborgan xat' };
  }

  await client.inboxes.messages.reply(inboxId, messageId, { text: autoReplyText() });
  return { handled: true, from, subject, reason: `javob yozildi: ${subject}` };
}