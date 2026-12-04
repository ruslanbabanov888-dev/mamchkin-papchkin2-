import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const WEBHOOK_SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
const FUNCTION_URL = "https://hfjfjmkvqdqmdkcdeoxj.supabase.co/functions/v1/telegram-bot";
const WEB_APP_URL = "https://ruslanbabanov888-dev.github.io/mamchkin-papchkin2-/";
const APP_ORIGIN = "https://ruslanbabanov888-dev.github.io";
const MAX_ARCHIVE_BYTES = 10 * 1024 * 1024;
const MAX_INIT_DATA_AGE_SECONDS = 12 * 60 * 60;

function corsHeaders(origin: string | null): Record<string, string> {
  if (origin !== APP_ORIGIN) return {};
  return {
    "access-control-allow-origin": APP_ORIGIN,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}

const json = (body: unknown, status = 200, extraHeaders: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extraHeaders }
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
  const first = text.trim().split(/\s+/, 1)[0] ?? "";
  return first.split("@", 1)[0].toLowerCase();
}

async function verifyTelegramInitData(raw: string): Promise<{ id: number }> {
  if (!BOT_TOKEN || !raw || raw.length > 8192) throw new Error("telegram_auth_invalid");
  const params = new URLSearchParams(raw);
  const suppliedHash = params.get("hash") ?? "";
  const authDate = Number(params.get("auth_date") ?? 0);
  const now = Math.floor(Date.now() / 1000);

  if (!suppliedHash || !Number.isInteger(authDate) || authDate <= 0 ||
      authDate > now + 60 || now - authDate > MAX_INIT_DATA_AGE_SECONDS) {
    throw new Error("telegram_auth_expired");
  }

  const checkString = [...params.entries()]
    .filter(([key]) => key !== "hash")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => key + "=" + value)
    .join("\n");

  const encoder = new TextEncoder();
  const firstKey = await crypto.subtle.importKey(
    "raw", encoder.encode("WebAppData"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const secret = await crypto.subtle.sign("HMAC", firstKey, encoder.encode(BOT_TOKEN));
  const secondKey = await crypto.subtle.importKey(
    "raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", secondKey, encoder.encode(checkString));
  const expectedHash = Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");

  if (!safeEqual(expectedHash, suppliedHash)) throw new Error("telegram_auth_invalid");

  let user: Record<string, unknown>;
  try { user = JSON.parse(params.get("user") ?? "{}"); } catch { throw new Error("telegram_user_invalid"); }
  const userId = user.id;
  if (typeof userId !== "number" || !Number.isSafeInteger(userId) || userId <= 0 || user.is_bot === true) {
    throw new Error("telegram_user_invalid");
  }
  return { id: userId };
}

function safeFileName(value: string): string {
  let name = String(value || "Family-Archive.html")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/[\r\n\0]/g, "")
    .trim()
    .slice(0, 100);
  if (!/\.html?$/i.test(name)) name += ".html";
  return name || "Family-Archive.html";
}

async function readMultipartWithLimit(req: Request): Promise<FormData> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!req.body || !contentType.toLowerCase().startsWith("multipart/form-data")) {
    throw new Error("invalid_multipart");
  }
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  const maxBodyBytes = MAX_ARCHIVE_BYTES + 128 * 1024;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBodyBytes) {
      await reader.cancel();
      throw new Error("file_too_large");
    }
    chunks.push(value);
  }
  const body = new Blob(chunks, { type: contentType });
  const bufferedRequest = new Request(req.url, {
    method: "POST",
    headers: { "content-type": contentType },
    body
  });
  return await bufferedRequest.formData();
}

async function saveFamilyBook(req: Request): Promise<Response> {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);
  if (origin !== APP_ORIGIN) return json({ error: "origin_not_allowed" }, 403);

  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_ARCHIVE_BYTES + 128 * 1024) {
    return json({ error: "file_too_large", max_bytes: MAX_ARCHIVE_BYTES }, 413, headers);
  }

  let form: FormData;
  try { form = await readMultipartWithLimit(req); } catch (error) {
    if (error instanceof Error && error.message === "file_too_large") {
      return json({ error: "file_too_large", max_bytes: MAX_ARCHIVE_BYTES }, 413, headers);
    }
    return json({ error: "invalid_multipart" }, 400, headers);
  }

  if (form.get("action") !== "save_family_book") return json({ error: "unsupported_action" }, 400, headers);

  let user: { id: number };
  try {
    user = await verifyTelegramInitData(String(form.get("init_data") ?? ""));
  } catch (error) {
    const code = error instanceof Error ? error.message : "telegram_auth_invalid";
    const status = code === "telegram_auth_expired" ? 401 : 403;
    return json({ error: code }, status, headers);
  }

  const document = form.get("document");
  if (!(document instanceof File)) return json({ error: "document_required" }, 400, headers);
  if (!document.size) return json({ error: "empty_book" }, 400, headers);
  if (document.size > MAX_ARCHIVE_BYTES) {
    return json({ error: "file_too_large", max_bytes: MAX_ARCHIVE_BYTES }, 413, headers);
  }
  if (document.type !== "text/html" && document.type !== "text/html;charset=utf-8") {
    return json({ error: "html_only" }, 415, headers);
  }

  const fileName = safeFileName(document.name);
  const language = form.get("language") === "en" ? "en" : "ru";
  const caption = language === "en"
    ? "Family book backup · Mamchkin & Papchkin"
    : "Резервная копия семейной книги · Мамчкин & Папчкин";

  try {
    const telegramForm = new FormData();
    telegramForm.set("chat_id", String(user.id));
    telegramForm.set("caption", caption);
    telegramForm.set("document", new File([document], fileName, { type: "text/html" }));

    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendDocument`, {
      method: "POST",
      body: telegramForm
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      console.error("Telegram archive sendDocument failed", result?.error_code ?? response.status);
      return json({ error: "telegram_delivery_failed" }, 502, headers);
    }

    return json({
      ok: true,
      message_id: result.result?.message_id ?? null,
      file_name: fileName,
      bytes: document.size
    }, 200, headers);
  } catch (error) {
    console.error("Telegram archive upload failed", error);
    return json({ error: "telegram_delivery_failed" }, 502, headers);
  }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    if (origin !== APP_ORIGIN) return new Response("Forbidden", { status: 403 });
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method === "GET") {
    return json({
      service: "mamchkin-papchkin-telegram-bot",
      configured: Boolean(BOT_TOKEN && WEBHOOK_SECRET),
      archive_backup: true,
      max_archive_bytes: MAX_ARCHIVE_BYTES
    });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!BOT_TOKEN || !WEBHOOK_SECRET) return json({ error: "Bot secrets are not configured" }, 503);

  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.toLowerCase().startsWith("multipart/form-data")) {
    return await saveFamilyBook(req);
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
      reply = "МАМЧКИН & ПАПЧКИН ❤️\n\nСемейная игра. Общие воспоминания. Ваша история.";
      replyMarkup = { inline_keyboard: [[{ text: "Открыть Мамчкин & Папчкин ❤️", web_app: { url: WEB_APP_URL } }]] };
      break;
    case "/help":
      reply = "МАМЧКИН & ПАПЧКИН ❤️\n\nЧтобы открыть главное меню, отправьте /start.\nКнигу можно сохранить в этом чате через кнопку «Сохранить в Telegram» в предпросмотре книги.";
      break;
    case "/about":
      reply = "МАМЧКИН & ПАПЧКИН — семейная игра, дополнительные колоды и интерактивная книга воспоминаний.\n\nРезервные копии книг сохраняются в вашем личном чате с ботом только по вашему запросу. ❤️";
      break;
    case "/language":
      reply = "Выбор языка пока доступен в настройках приложения.";
      break;
    case "/privacy":
      reply = "Конфиденциальность ❤️\n\nФото, видео, аудио и заметки по умолчанию остаются на устройстве. Если вы вручную выберете «Сохранить в Telegram», полная HTML-книга вместе с вложениями будет передана через Supabase в Telegram и появится в этом личном чате. Файл не сохраняется в Supabase Storage или базе данных. Ничего не отправляется без подтверждения.";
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