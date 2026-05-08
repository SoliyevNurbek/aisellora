import { Telegraf } from "telegraf";
import { env } from "./env";
import { sendInboundMessage } from "./services/backend";

const bot = new Telegraf(env.TELEGRAM_BOT_TOKEN);
const sellerSession = new Map<number, string>();
let launchAttempts = 0;

function resolveSellerId(text?: string, userId?: number) {
  if (text?.startsWith("/start ")) {
    const payload = text.replace("/start ", "").trim();
    if (payload) {
      return payload.replace("seller_", "");
    }
  }

  if (userId && sellerSession.has(userId)) {
    return sellerSession.get(userId);
  }

  return env.DEFAULT_SELLER_ID;
}

bot.start(async (ctx) => {
  const sellerId = resolveSellerId(ctx.message.text, ctx.from.id);
  if (sellerId) {
    sellerSession.set(ctx.from.id, sellerId);
  }

  let welcomeReply = "Assalomu alaykum! Sellora AI'ga xush kelibsiz. Mahsulot, narx, yetkazib berish yoki buyurtma haqida yozishingiz mumkin.";

  if (sellerId) {
    try {
      const response = await sendInboundMessage({
        sellerId,
        telegramUserId: String(ctx.from.id),
        firstName: ctx.from.first_name,
        lastName: ctx.from.last_name,
        username: ctx.from.username,
        message: "/start",
      });
      if (response.reply) {
        welcomeReply = response.reply;
      }
    } catch {
      // Keep the local welcome message even if backend reset is unavailable.
    }
  }

  await ctx.reply(welcomeReply);
});

bot.on("contact", async (ctx) => {
  const sellerId = resolveSellerId(undefined, ctx.from.id);
  if (!sellerId) {
    await ctx.reply("Seller is not configured for this chat.");
    return;
  }

  try {
    const response = await sendInboundMessage({
      sellerId,
      telegramUserId: String(ctx.from.id),
      firstName: ctx.from.first_name,
      lastName: ctx.from.last_name,
      username: ctx.from.username,
      phone: ctx.message.contact.phone_number,
      message: "Customer shared phone number",
    });

    await ctx.reply(response.reply);
  } catch (error) {
    await ctx.reply(error instanceof Error ? error.message : "I couldn't reach the sales engine right now. Please try again in a moment.");
  }
});

bot.on("location", async (ctx) => {
  const sellerId = resolveSellerId(undefined, ctx.from.id);
  if (!sellerId) {
    await ctx.reply("Seller is not configured for this chat.");
    return;
  }

  try {
    const response = await sendInboundMessage({
      sellerId,
      telegramUserId: String(ctx.from.id),
      firstName: ctx.from.first_name,
      lastName: ctx.from.last_name,
      username: ctx.from.username,
      locationLat: ctx.message.location.latitude,
      locationLng: ctx.message.location.longitude,
      location: `${ctx.message.location.latitude}, ${ctx.message.location.longitude}`,
      message: "Customer shared location",
    });

    await ctx.reply(response.reply);
  } catch (error) {
    await ctx.reply(error instanceof Error ? error.message : "I couldn't reach the sales engine right now. Please try again in a moment.");
  }
});

bot.on("text", async (ctx) => {
  if (/^\/start\b/i.test(ctx.message.text)) {
    return;
  }

  const sellerId = resolveSellerId(ctx.message.text, ctx.from.id);
  if (!sellerId) {
    await ctx.reply("Seller is not configured for this chat. Use a deep link with the seller ID or set DEFAULT_SELLER_ID.");
    return;
  }

  sellerSession.set(ctx.from.id, sellerId);

  try {
    const response = await sendInboundMessage({
      sellerId,
      telegramUserId: String(ctx.from.id),
      firstName: ctx.from.first_name,
      lastName: ctx.from.last_name,
      username: ctx.from.username,
      message: ctx.message.text,
    });

    await ctx.reply(response.reply);
  } catch (error) {
    await ctx.reply(error instanceof Error ? error.message : "I couldn't reach the sales engine right now. Please try again in a moment.");
  }
});

async function launchBotWithRetry() {
  launchAttempts += 1;

  try {
    await bot.launch();
    launchAttempts = 0;
    console.log("[bot] Telegram bot started successfully");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown bot launch error";
    const delayMs = Math.min(30000, 5000 * launchAttempts);
    console.error(`[bot] Launch failed: ${message}. Retrying in ${delayMs / 1000}s`);
    setTimeout(() => {
      void launchBotWithRetry();
    }, delayMs);
  }
}

void launchBotWithRetry();

bot.catch((error) => {
  console.error("[bot] Runtime error", error);
});

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
