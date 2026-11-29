/**
 * AgentMail webhook serveri va demo.
 *
 *   npm run agentmail        — http://127.0.0.1:8787/webhooks/agentmail manzilini kutadi
 *   npm run agentmail:demo   — test xat yuborib, AgentMail javob berishini tekshiradi
 *
 * Webhookni AgentMail console da shu manzilga ulang; tashqi tarmoqdan ko'rinishi
 * uchun ngrok kabi tunnel kerak bo'ladi.
 */
import http from 'node:http';
import {
  WEBHOOK_PATH,
  createClient,
  createVerifier,
  ensureInbox,
  handleInboundEmail,
  readApiKey,
  readWebhookSecret,
} from './agentmail.mjs';

const PORT = Number(process.env.AGENTMAIL_PORT ?? 8787);
const HOST = process.env.AGENTMAIL_HOST ?? '127.0.0.1';

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

/** AgentMail (Svix) imzo uchun aynan shu uchta sarlavhani yuboradi. */
const svixHeaders = (headers) => ({
  'svix-id': headers['svix-id'],
  'svix-timestamp': headers['svix-timestamp'],
  'svix-signature': headers['svix-signature'],
});

function startServer() {
  const client = createClient();

  const server = http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url ?? '/', `http://${req.headers.host ?? `${HOST}:${PORT}`}`);

    if (req.method === 'GET' && pathname === '/health') {
      return json(res, 200, {
        ok: true,
        apiKey: Boolean(readApiKey()),
        webhookSecret: Boolean(readWebhookSecret()),
      });
    }

    if (pathname !== WEBHOOK_PATH) return json(res, 404, { error: 'Topilmadi' });
    if (req.method !== 'POST') return json(res, 405, { error: 'Faqat POST qabul qilinadi' });
    if (!readWebhookSecret()) {
      return json(res, 503, { error: "AGENTMAIL_WEBHOOK_SECRET sozlanmagan" });
    }

    let raw;
    try {
      raw = await readBody(req);
    } catch (error) {
      console.error('[agentmail] so\'rovni o\'qishda xato:', error.message);
      return json(res, 400, { error: 'So\'rov o\'qilmadi' });
    }

    let event;
    try {
      createVerifier().verify(raw, svixHeaders(req.headers));
      event = JSON.parse(raw.toString('utf8'));
    } catch (error) {
      console.warn("[agentmail] imzo tekshiruvdan o'tmadi:", error.message);
      return json(res, 401, { error: "Imzo noto'g'ri" });
    }

    json(res, 202, { ok: true });

    handleInboundEmail(client, event)
      .then((result) => console.log(`[agentmail] ${result.reason ?? ''}`))
      .catch((error) => console.error('[agentmail] javob yozishda xato:', error.message));
  });

  server.listen(PORT, HOST, () => {
    console.log(`AgentMail webhook: http://${HOST}:${PORT}${WEBHOOK_PATH}`);
    console.log(
      `Imzo siri: ${readWebhookSecret() ? 'sozlangan' : "bo'sh — .env ga AGENTMAIL_WEBHOOK_SECRET yozing"}`,
    );
  });

  return server;
}

async function runDemo() {
  const client = createClient();
  const inbox = await ensureInbox(client);
  console.log(`Pochta qutisi tayyor: ${inbox.email}`);

  const to = (process.env.AGENTMAIL_DEMO_TO ?? '').trim() || inbox.email;
  const sent = await client.inboxes.messages.send(inbox.inboxId, {
    to,
    subject: 'Aminjon Oil Servis — AgentMail ulanish testi',
    text: [
      'Assalomu alaykum!',
      '',
      "Bu AgentMail SDK orqali yuborilgan test xat: agent o'z pochta qutisidan",
      'buyurtmalar haqida xat yubora oladi va kelgan javoblarni qabul qiladi.',
      '',
      'Aminjon Oil Servis',
    ].join('\n'),
  });
  console.log(`Xat yuborildi: ${sent?.messageId ?? sent?.message_id ?? 'ok'} -> ${to}`);

  const list = await client.inboxes.messages.list(inbox.inboxId, { limit: 5 });
  const messages = list?.messages ?? [];
  console.log(`AgentMail javob berdi: qutida ${list?.count ?? messages.length} xabar.`);
  for (const message of messages) console.log(` - ${message.subject ?? '(mavzusiz)'}`);
}

if (process.argv.includes('--demo')) {
  runDemo().catch((error) => {
    console.error('AgentMail demo xatosi:', error?.body?.message ?? error.message);
    process.exit(1);
  });
} else if (!readApiKey()) {
  console.error("AGENTMAIL_API_KEY bo'sh. .env fayliga kalitni yozing (namuna: .env.example).");
  process.exit(1);
} else {
  startServer();
}