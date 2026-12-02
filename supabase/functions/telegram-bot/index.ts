import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const WEBHOOK_SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

function safeEqual(a: string, b: string): boolean {
  const aa = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i] ^ bb[i];
  return diff === 0;
}

async function telegram(method: string, payload: Record<string, unknown>) {
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error(`Telegram API request failed: ${method}`);
  return result;
}

function commandOf(text: string): string {
  const first = text.trim().split(/\s+/, 1)[0] ?? "";
  return first.split("@", 1)[0].toLowerCase();
}

Deno.serve(async (req: Request) => {
  if (req.method === "GET") {
    return json({
      service: "mamchkin-papchkin-telegram-bot",
      configured: Boolean(BOT_TOKEN && WEBHOOK_SECRET),
      ready: Boolean(BOT_TOKEN && WEBHOOK_SECRET),
    });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!BOT_TOKEN || !WEBHOOK_SECRET) return json({ error: "Bot secrets are not configured" }, 503);

  const suppliedSecret = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!safeEqual(suppliedSecret, WEBHOOK_SECRET)) return json({ error: "Unauthorized" }, 401);

  let update: Record<string, any>;
  try {
    update = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const message = update.message ?? update.edited_message;
  const chatId = message?.chat?.id;
  const text = typeof message?.text === "string" ? message.text : "";
  if (!chatId || !text) return json({ ok: true, ignored: true });

  let reply: string;
  switch (commandOf(text)) {
    case "/start":
      reply = "Привет! ❤️ Это Mamchkin & Papchkin.\n\nМы готовим запуск полноценной семейной игры, дополнительных колод и интерактивной книги воспоминаний. Скоро здесь появится кнопка запуска приложения.";
      break;
    case "/help":
      reply = "Mamchkin & Papchkin ❤️\n\nЗдесь появится запуск игры и помощь по приложению. Пока мы настраиваем Telegram-версию.\n\nКоманды: /start, /help, /language, /privacy";
      break;
    case "/language":
      reply = "Выбор языка появится в настройках приложения. Планируем поддержку 7 языков.";
      break;
    case "/privacy":
      reply = "Конфиденциальность ❤️\n\nМы проектируем приложение так, чтобы личные семейные фото, видео, аудио и заметки хранились на устройстве по умолчанию. Резервное копирование в облако будет только по желанию пользователя.";
      break;
    default:
      reply = "Чтобы начать, отправьте /start. ❤️";
  }

  try {
    await telegram("sendMessage", { chat_id: chatId, text: reply });
    return json({ ok: true });
  } catch {
    return json({ error: "Could not send Telegram reply" }, 502);
  }
});
