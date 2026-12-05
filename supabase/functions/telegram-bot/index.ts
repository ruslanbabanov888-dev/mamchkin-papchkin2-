import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const WEBHOOK_SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
const FUNCTION_URL = "https://hfjfjmkvqdqmdkcdeoxj.supabase.co/functions/v1/telegram-bot";
const WEB_APP_URL = "https://ruslanbabanov888-dev.github.io/mamchkin-papchkin2-/";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" }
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

async function registerBotCommands() {
  if (!BOT_TOKEN) return;
  try {
    await telegram("setMyCommands", {
      commands: [
        { command: "start", description: "Открыть главное меню" },
        { command: "help", description: "Помощь по боту" },
        { command: "about", description: "О проекте" },
        { command: "language", description: "Выбрать язык" },
        { command: "privacy", description: "Конфиденциальность" }
      ]
    });
    console.log("Telegram bot commands registered");
  } catch (error) {
    console.error("Telegram command registration failed", error);
  }
}

await registerBotCommands();

function commandOf(text: string): string {
  const first = text.trim().split(/\\s+/, 1)[0] ?? "";
  return first.split("@", 1)[0].toLowerCase();
}

Deno.serve(async (req: Request) => {
  if (req.method === "GET") {
    return json({
      service: "mamchkin-papchkin-telegram-bot",
      configured: Boolean(BOT_TOKEN && WEBHOOK_SECRET),
      archive_backup: false,
      personal_media_upload: false
    });
  }

  if (req.method === "OPTIONS") return new Response(null, { status: 204 });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!BOT_TOKEN || !WEBHOOK_SECRET) return json({ error: "Bot secrets are not configured" }, 503);

  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.toLowerCase().startsWith("multipart/form-data")) {
    return json({ error: "archive_disabled", message: "Family-book uploads are permanently disabled." }, 410);
  }

  const setupKey = req.headers.get("x-setup-key") ?? "";
  if (safeEqual(setupKey, WEBHOOK_SECRET)) {
    try {
      const result = await telegram("setWebhook", {
        url: FUNCTION_URL,
        secret_token: WEBHOOK_SECRET,
        allowed_updates: ["message", "edited_message"],
        drop_pending_updates: false
      });
      return json({ ok: true, webhook: result.result });
    } catch {
      return json({ error: "Telegram webhook setup failed. Check bot token and secret format." }, 502);
    }
  }

  const suppliedSecret = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!safeEqual(suppliedSecret, WEBHOOK_SECRET)) return json({ error: "Unauthorized" }, 401);

  let update: Record<string, any>;
  try { update = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

  const message = update.message ?? update.edited_message;
  const chatId = message?.chat?.id;
  const text = typeof message?.text === "string" ? message.text : "";
  if (!chatId || !text) return json({ ok: true, ignored: true });

  let reply: string;
  let replyMarkup: Record<string, unknown> | undefined;
  switch (commandOf(text)) {
    case "/start":
      reply = "МАМЧКИН & ПАПЧКИН ❤️\\n\\nСемейная игра. Общие воспоминания. Ваша история.";
      replyMarkup = { inline_keyboard: [[{ text: "Открыть Мамчкин & Папчкин ❤️", web_app: { url: WEB_APP_URL } }]] };
      break;
    case "/help":
      reply = "МАМЧКИН & ПАПЧКИН ❤️\\n\\nЧтобы открыть главное меню, отправьте /start. Настройки языка находятся внутри приложения. Личные заметки и медиафайлы остаются на вашем устройстве.";
      break;
    case "/about":
      reply = "МАМЧКИН & ПАПЧКИН — семейная игра, дополнительные колоды и интерактивная книга воспоминаний. ❤️";
      break;
    case "/language":
      reply = "Выбор языка доступен в настройках приложения.";
      break;
    case "/privacy":
      reply = "Конфиденциальность ❤️\\n\\nФото, видео, аудио, заметки и семейные книги хранятся локально на устройстве. Бот не принимает и не сохраняет личные книги или вложения. Сообщения с командами обрабатываются для ответа бота.";
      break;
    default:
      reply = "Чтобы начать, отправьте /start. ❤️";
  }

  try {
    await telegram("sendMessage", { chat_id: chatId, text: reply, ...(replyMarkup ? { reply_markup: replyMarkup } : {}) });
    return json({ ok: true });
  } catch {
    return json({ error: "Could not send Telegram reply" }, 502);
  }
});
