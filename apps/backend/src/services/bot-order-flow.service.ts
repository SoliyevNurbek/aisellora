import { Customer, Prisma, Product, type BusinessProfile, type DeliveryType } from "@prisma/client";
import type { AiSalesResponse } from "@sellora/shared";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import {
  buildOrderConfirmationMessage,
  calculateDeliveryFee,
  clearOrderDraft,
  createOrReplaceOrderDraft,
  finalizeOrder,
  getLatestRecommendedProducts,
} from "./order.service";

type SellerContext = {
  id: string;
  products: Product[];
  businessProfile: BusinessProfile;
};

type BotMessageInput = {
  sellerId: string;
  telegramUserId: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  message: string;
  phone?: string;
  location?: string;
  locationLat?: number;
  locationLng?: number;
};

type Language = "uz" | "ru" | "en";

type Intent =
  | "GREETING"
  | "PRODUCT_SEARCH"
  | "DELIVERY_QUESTION"
  | "ORDER_INTENT"
  | "ORDER_CONFIRMATION"
  | "ORDER_CANCEL"
  | "TOPIC_CHANGE"
  | "UNKNOWN";

const CANCEL_PATTERN = /\b(bekor qil|buyurtmani bekor qil|cancel|stop|отмена)\b/i;
const CONFIRM_PATTERN = /\b(ha|xa|yes|confirm|tasdiq|ok|mayli|да|beravering|bo'ladi|оформим)\b/i;
const PICKUP_PATTERN = /\b(1|pickup|olib ket|o'zim olib|самовывоз)\b/i;
const DELIVERY_PATTERN = /\b(2|delivery|yetkazib|доставка)\b/i;
const ORDER_PATTERN =
  /\b(olmoqchiman|zakaz qilaman|buyurtma beraman|bering|оформить|закажу|беру|sotib olaman|i want to order|place order)\b/i;
const PRODUCT_PATTERN =
  /\b(airpod|airpods|quloqchin|naushnik|charger|zaryad|power bank|case|phone|telefon|watch|hoodie|futbolka|mahsulot|товар|product)\b/i;
const TOPIC_CHANGE_PATTERN =
  /\b(other|boshqa|yana boshqa|noviy tovar|new product|другой товар|другая модель)\b/i;
const PAYMENT_PATTERNS: Array<{ method: string; pattern: RegExp }> = [
  { method: "naqd", pattern: /\b(naqd|налич|cash)\b/i },
  { method: "karta", pattern: /\b(karta|card|карта)\b/i },
  { method: "bank o'tkazma", pattern: /\b(bank o'tkazma|bank otkazma|transfer|перевод)\b/i },
];

function detectLanguage(message: string): Language {
  const normalized = message.toLowerCase();

  if (/[а-яё]/i.test(message)) {
    return "ru";
  }

  if (/(salom|assalom|kerak|bormi|qancha|narx|yetkazib|buyurtma|olmoqchiman|maqsad|byudjet)/i.test(normalized)) {
    return "uz";
  }

  return "en";
}

function classifyIntent(message: string): Intent {
  const normalized = message.trim().toLowerCase();

  if (CANCEL_PATTERN.test(normalized)) {
    return "ORDER_CANCEL";
  }

  if (TOPIC_CHANGE_PATTERN.test(normalized)) {
    return "TOPIC_CHANGE";
  }

  if (/^\/start\b/i.test(normalized) || /\b(salom|assalom|hello|hi|привет)\b/i.test(normalized)) {
    return "GREETING";
  }

  if (ORDER_PATTERN.test(normalized)) {
    return "ORDER_INTENT";
  }

  if (CONFIRM_PATTERN.test(normalized)) {
    return "ORDER_CONFIRMATION";
  }

  if (/(yetkazib|delivery|доставка|olib ket|pickup|самовывоз)/i.test(normalized)) {
    return "DELIVERY_QUESTION";
  }

  if (PRODUCT_PATTERN.test(normalized)) {
    return "PRODUCT_SEARCH";
  }

  return "UNKNOWN";
}

function buildReply(
  language: Language,
  text: { uz: string; ru: string; en: string },
  customerIntent: AiSalesResponse["customer_intent"] = "question",
  nextAction: AiSalesResponse["next_action"] = "ask_question",
  leadStatus: AiSalesResponse["lead_status"] = "cold",
  leadScore = customerIntent === "order" ? 85 : 30,
): AiSalesResponse {
  const reply = language === "ru" ? text.ru : language === "en" ? text.en : text.uz;

  return {
    reply,
    recommended_products: [],
    lead_score: leadScore,
    lead_status: leadStatus,
    customer_intent: customerIntent,
    next_action: nextAction,
    summary: reply,
  };
}

function getExpiryDate() {
  return new Date(Date.now() + env.ORDER_SESSION_TIMEOUT_MINUTES * 60 * 1000);
}

function detectDeliveryChoice(message: string): DeliveryType | null {
  if (PICKUP_PATTERN.test(message)) {
    return "pickup";
  }

  if (DELIVERY_PATTERN.test(message)) {
    return "delivery";
  }

  return null;
}

function looksLikePhone(value?: string) {
  if (!value) {
    return false;
  }

  const normalized = value.replace(/[^\d+]/g, "");
  return normalized.length >= 9;
}

function parsePaymentMethod(message: string) {
  const matched = PAYMENT_PATTERNS.find((entry) => entry.pattern.test(message));
  return matched?.method ?? null;
}

function findProductsInMessage(message: string, products: Product[]) {
  const normalized = message.toLowerCase();

  return products.filter(
    (product) =>
      product.stockStatus === "in_stock" &&
      (normalized.includes(product.name.toLowerCase()) ||
        normalized.includes(product.category.toLowerCase()) ||
        product.tags.some((tag) => normalized.includes(tag.toLowerCase()))),
  );
}

function buildMapLink(profile: BusinessProfile) {
  if (profile.storeLocationLat && profile.storeLocationLng) {
    return `https://maps.google.com/?q=${profile.storeLocationLat.toString()},${profile.storeLocationLng.toString()}`;
  }

  if (profile.location) {
    return profile.location;
  }

  return null;
}

function buildDeliveryChoicePrompt(language: Language, profile: BusinessProfile) {
  if (language === "ru") {
    return `Как вам удобно получить заказ?\n${profile.pickupEnabled ? "1) Самовывоз\n" : ""}${profile.deliveryEnabled ? "2) Доставка" : ""}`.trim();
  }

  if (language === "en") {
    return `How would you like to receive the order?\n${profile.pickupEnabled ? "1) Pickup\n" : ""}${profile.deliveryEnabled ? "2) Delivery" : ""}`.trim();
  }

  return `Buyurtmani qanday olasiz?\n${profile.pickupEnabled ? "1) Olib ketish\n" : ""}${profile.deliveryEnabled ? "2) Yetkazib berish" : ""}`.trim();
}

function buildProductChoiceReply(language: Language, productNames: string[]) {
  const names = productNames.join(", ");

  return buildReply(
    language,
    {
      uz: `Buyurtma uchun qaysi mahsulotni tanlaysiz? Hozir ko'rilgan variantlar: ${names}. Aniq nomini yozing.`,
      ru: `Какой именно товар выбираете для заказа? Сейчас обсуждались варианты: ${names}. Напишите точное название.`,
      en: `Which exact product would you like to order? The recent options were: ${names}. Please send the exact name.`,
    },
    "product_search",
    "ask_question",
    "warm",
    60,
  );
}

function buildOrderDraftCreatedReply(language: Language, productNames: string[]) {
  const selected = productNames.join(", ");

  return buildReply(
    language,
    {
      uz: `Tanladik: ${selected}. Shu mahsulot(lar) bo'yicha davom etamizmi?`,
      ru: `Выбрали: ${selected}. Продолжаем заказ по этим товарам?`,
      en: `Selected: ${selected}. Shall we continue the order for these products?`,
    },
    "order",
    "collect_contact",
    "hot",
    80,
  );
}

function buildFallback(language: Language) {
  return buildReply(
    language,
    {
      uz: "Kechirasiz, sizni to'liq tushunmadim. Mahsulot nomi yoki savolingizni yozsangiz, yordam beraman.",
      ru: "Извините, я не до конца понял вас. Напишите название товара или ваш вопрос, и я помогу.",
      en: "Sorry, I did not fully understand. Please send the product name or your question, and I will help.",
    },
    "unknown",
    "ask_question",
    "cold",
    15,
  );
}

function buildOrderSummary(input: {
  language: Language;
  productNames: string[];
  subtotal: Prisma.Decimal;
  deliveryType: DeliveryType;
  deliveryFee: Prisma.Decimal;
  totalPrice: Prisma.Decimal;
  estimatedDeliveryTime?: string | null;
  pickupTime?: string | null;
  address?: string | null;
  note?: string | null;
}) {
  const deliveryLabel =
    input.deliveryType === "pickup"
      ? input.language === "ru"
        ? "самовывоз"
        : input.language === "en"
          ? "pickup"
          : "olib ketish"
      : input.language === "ru"
        ? "доставка"
        : input.language === "en"
          ? "delivery"
          : "yetkazib berish";

  const lines =
    input.language === "ru"
      ? [
          `Товары: ${input.productNames.join(", ")}`,
          `Сумма товаров: ${input.subtotal.toFixed(2)}`,
          `Способ получения: ${deliveryLabel}`,
          `Доставка: ${input.deliveryFee.toFixed(2)}`,
          `Итого: ${input.totalPrice.toFixed(2)}`,
          input.address ? `Адрес: ${input.address}` : null,
          input.pickupTime ? `Время получения: ${input.pickupTime}` : null,
          input.estimatedDeliveryTime ? `Ориентир по времени: ${input.estimatedDeliveryTime}` : null,
          input.note,
          "Подтверждаете заказ?",
        ]
      : input.language === "en"
        ? [
            `Products: ${input.productNames.join(", ")}`,
            `Subtotal: ${input.subtotal.toFixed(2)}`,
            `Delivery type: ${deliveryLabel}`,
            `Delivery fee: ${input.deliveryFee.toFixed(2)}`,
            `Total: ${input.totalPrice.toFixed(2)}`,
            input.address ? `Address: ${input.address}` : null,
            input.pickupTime ? `Pickup time: ${input.pickupTime}` : null,
            input.estimatedDeliveryTime ? `Estimated time: ${input.estimatedDeliveryTime}` : null,
            input.note,
            "Do you confirm the order?",
          ]
        : [
            `Mahsulotlar: ${input.productNames.join(", ")}`,
            `Mahsulot narxi: ${input.subtotal.toFixed(2)}`,
            `Olish turi: ${deliveryLabel}`,
            `Yetkazib berish: ${input.deliveryFee.toFixed(2)}`,
            `Jami: ${input.totalPrice.toFixed(2)}`,
            input.address ? `Manzil: ${input.address}` : null,
            input.pickupTime ? `Olib ketish vaqti: ${input.pickupTime}` : null,
            input.estimatedDeliveryTime ? `Taxminiy vaqt: ${input.estimatedDeliveryTime}` : null,
            input.note,
            "Buyurtmani tasdiqlaysizmi?",
          ];

  return lines.filter(Boolean).join("\n");
}

async function updateDraft(customerId: string, data: Prisma.OrderDraftUpdateInput) {
  return prisma.orderDraft.update({
    where: { customerId },
    data,
  });
}

async function loadFreshDraft(customerId: string) {
  const draft = await prisma.orderDraft.findUnique({ where: { customerId } });

  if (!draft) {
    return null;
  }

  if (draft.stateExpiresAt && draft.stateExpiresAt.getTime() < Date.now()) {
    await clearOrderDraft(customerId);
    return null;
  }

  return draft;
}

async function prepareConfirmation(input: {
  customerId: string;
  seller: SellerContext;
  language: Language;
  draft: {
    productNames: string[];
    subtotal: Prisma.Decimal | null;
    deliveryType: DeliveryType;
    customerAddress?: string | null;
    customerLocationLat?: number;
    customerLocationLng?: number;
    pickupTime?: string | null;
  };
}) {
  const subtotal = input.draft.subtotal ?? new Prisma.Decimal(0);
  const deliveryFee =
    input.draft.deliveryType === "delivery"
      ? calculateDeliveryFee(subtotal, {
          deliveryEnabled: input.seller.businessProfile.deliveryEnabled,
          pickupEnabled: input.seller.businessProfile.pickupEnabled,
          storeAddress: input.seller.businessProfile.storeAddress,
          workingHours: input.seller.businessProfile.workingHours,
          baseDeliveryFee: input.seller.businessProfile.baseDeliveryFee,
          freeDeliveryThreshold: input.seller.businessProfile.freeDeliveryThreshold,
          estimatedDeliveryTime: input.seller.businessProfile.estimatedDeliveryTime,
          pickupPreparationTime: input.seller.businessProfile.pickupPreparationTime,
        })
      : new Prisma.Decimal(0);

  const estimatedDeliveryTime =
    input.draft.deliveryType === "delivery"
      ? input.seller.businessProfile.estimatedDeliveryTime
      : input.seller.businessProfile.pickupPreparationTime ?? input.seller.businessProfile.estimatedDeliveryTime;

  const totalPrice = subtotal.add(deliveryFee);
  const freeDeliveryReached =
    input.draft.deliveryType === "delivery" &&
    input.seller.businessProfile.freeDeliveryThreshold &&
    subtotal.gte(input.seller.businessProfile.freeDeliveryThreshold);

  await updateDraft(input.customerId, {
    currentStep: "WAITING_CONFIRMATION",
    deliveryType: input.draft.deliveryType,
    customerAddress: input.draft.customerAddress ?? null,
    customerLocationLat:
      input.draft.customerLocationLat !== undefined ? new Prisma.Decimal(input.draft.customerLocationLat) : null,
    customerLocationLng:
      input.draft.customerLocationLng !== undefined ? new Prisma.Decimal(input.draft.customerLocationLng) : null,
    deliveryFee,
    estimatedDeliveryTime: estimatedDeliveryTime ?? null,
    pickupTime: input.draft.pickupTime ?? null,
    stateExpiresAt: getExpiryDate(),
  });

  return buildReply(
    input.language,
    {
      uz: buildOrderSummary({
        language: input.language,
        productNames: input.draft.productNames,
        subtotal,
        deliveryType: input.draft.deliveryType,
        deliveryFee,
        totalPrice,
        estimatedDeliveryTime,
        pickupTime: input.draft.pickupTime,
        address: input.draft.customerAddress,
        note: freeDeliveryReached ? "Buyurtmangiz bepul yetkazib berish shartiga tushdi." : null,
      }),
      ru: buildOrderSummary({
        language: input.language,
        productNames: input.draft.productNames,
        subtotal,
        deliveryType: input.draft.deliveryType,
        deliveryFee,
        totalPrice,
        estimatedDeliveryTime,
        pickupTime: input.draft.pickupTime,
        address: input.draft.customerAddress,
        note: freeDeliveryReached ? "По вашему заказу действует бесплатная доставка." : null,
      }),
      en: buildOrderSummary({
        language: input.language,
        productNames: input.draft.productNames,
        subtotal,
        deliveryType: input.draft.deliveryType,
        deliveryFee,
        totalPrice,
        estimatedDeliveryTime,
        pickupTime: input.draft.pickupTime,
        address: input.draft.customerAddress,
        note: freeDeliveryReached ? "Your order qualifies for free delivery." : null,
      }),
    },
    "order",
    "collect_contact",
    "hot",
    90,
  );
}

async function finalizeDraftOrder(input: {
  customerId: string;
  seller: SellerContext;
  language: Language;
  paymentMethod: string;
}) {
  const draft = await prisma.orderDraft.findUnique({ where: { customerId: input.customerId } });

  if (!draft || !draft.subtotal || !draft.deliveryType) {
    await clearOrderDraft(input.customerId);
    return buildFallback(input.language);
  }

  const products = input.seller.products.filter((product) => draft.productNames.includes(product.name));
  if (products.length === 0) {
    await clearOrderDraft(input.customerId);
    return buildReply(
      input.language,
      {
        uz: "Tanlangan mahsulotlar topilmadi. Mahsulot nomini qayta yozing.",
        ru: "Выбранные товары не найдены. Напишите название товара еще раз.",
        en: "The selected products could not be found. Please send the product name again.",
      },
      "product_search",
      "ask_question",
      "warm",
      55,
    );
  }

  const { order, totalPrice, productSnapshots } = await finalizeOrder({
    sellerId: input.seller.id,
    customerId: input.customerId,
    deliveryType: draft.deliveryType,
    customerAddress: draft.customerAddress,
    customerLocationLat: draft.customerLocationLat ? Number(draft.customerLocationLat) : null,
    customerLocationLng: draft.customerLocationLng ? Number(draft.customerLocationLng) : null,
    deliveryFee: draft.deliveryFee ?? new Prisma.Decimal(0),
    estimatedDeliveryTime: draft.estimatedDeliveryTime,
    pickupTime: draft.pickupTime,
    subtotal: draft.subtotal,
    products,
  });

  await clearOrderDraft(input.customerId);

  const paymentLine =
    input.language === "ru"
      ? `Способ оплаты: ${input.paymentMethod}.`
      : input.language === "en"
        ? `Payment method: ${input.paymentMethod}.`
        : `To'lov turi: ${input.paymentMethod}.`;

  return {
    reply: `${buildOrderConfirmationMessage({
      language: input.language,
      products: productSnapshots,
      subtotal: draft.subtotal,
      deliveryFee: draft.deliveryFee ?? new Prisma.Decimal(0),
      totalPrice,
      estimatedDeliveryTime: order.estimatedDeliveryTime,
      status: order.status,
      deliveryType: order.deliveryType,
    })}\n${paymentLine}`,
    recommended_products: productSnapshots.map((product) => product.name),
    lead_score: 98,
    lead_status: "ordered",
    customer_intent: "order",
    next_action: "close_sale",
    summary: `Order finalized with payment method ${input.paymentMethod}.`,
  } satisfies AiSalesResponse;
}

async function resolveOrderProducts(input: {
  seller: SellerContext;
  customerId: string;
  message: string;
}) {
  const directMatches = findProductsInMessage(input.message, input.seller.products);
  if (directMatches.length > 0) {
    return directMatches;
  }

  const recentRecommended = await getLatestRecommendedProducts(input.seller.id, input.customerId);
  if (recentRecommended.length === 1) {
    return input.seller.products.filter(
      (product) => product.stockStatus === "in_stock" && recentRecommended.includes(product.name),
    );
  }

  return [];
}

export async function handleBotOrderFlow(input: {
  seller: SellerContext;
  customer: Customer;
  body: BotMessageInput;
}): Promise<AiSalesResponse | null> {
  const message = input.body.message.trim();
  const detectedLanguage = detectLanguage(message);
  const intent = classifyIntent(message);

  if (intent === "ORDER_CANCEL") {
    await clearOrderDraft(input.customer.id);
    return buildReply(
      detectedLanguage,
      {
        uz: "Mayli, joriy buyurtma holatini yopdim. Xohlasangiz boshqa mahsulot bo'yicha davom etamiz.",
        ru: "Хорошо, текущий заказ закрыт. Если хотите, можем продолжить по другому товару.",
        en: "Alright, I closed the current order. If you want, we can continue with another product.",
      },
      "random",
      "ask_question",
      "cold",
      20,
    );
  }

  const draft = await loadFreshDraft(input.customer.id);
  const language = draft ? (draft.language as Language) : detectedLanguage;

  if (draft && (intent === "TOPIC_CHANGE" || intent === "PRODUCT_SEARCH")) {
    await clearOrderDraft(input.customer.id);
    return buildReply(
      language,
      {
        uz: "Yangi mavzuga o'tdik. Oldingi buyurtma holatini yopdim. Endi qaysi mahsulot qiziqtirayotganini yozing.",
        ru: "Перешли к новой теме. Я закрыл предыдущий заказ. Теперь напишите, какой товар вас интересует.",
        en: "We switched to a new topic. I closed the previous order. Now tell me which product you need.",
      },
      "question",
      "ask_question",
      "cold",
      20,
    );
  }

  if (draft) {
    if (draft.currentStep === "WAITING_PRODUCT_CONFIRMATION") {
      if (intent !== "ORDER_CONFIRMATION") {
        await clearOrderDraft(input.customer.id);
        return buildReply(
          language,
          {
            uz: "Mayli, buyurtmani to'xtatdim. Xohlasangiz mahsulotni qayta tanlab davom etamiz.",
            ru: "Хорошо, я остановил оформление. Если хотите, можем снова выбрать товар.",
            en: "Alright, I stopped the order flow. If you want, we can choose the product again.",
          },
          "question",
          "ask_question",
        );
      }

      await updateDraft(input.customer.id, {
        currentStep: "WAITING_DELIVERY_METHOD",
        stateExpiresAt: getExpiryDate(),
      });

      return buildReply(
        language,
        {
          uz: buildDeliveryChoicePrompt(language, input.seller.businessProfile),
          ru: buildDeliveryChoicePrompt(language, input.seller.businessProfile),
          en: buildDeliveryChoicePrompt(language, input.seller.businessProfile),
        },
        "order",
        "collect_contact",
        "hot",
        85,
      );
    }

    if (draft.currentStep === "WAITING_DELIVERY_METHOD") {
      const choice = detectDeliveryChoice(message);
      if (!choice) {
        return buildReply(
          language,
          {
            uz: buildDeliveryChoicePrompt(language, input.seller.businessProfile),
            ru: buildDeliveryChoicePrompt(language, input.seller.businessProfile),
            en: buildDeliveryChoicePrompt(language, input.seller.businessProfile),
          },
          "order",
          "collect_contact",
          "hot",
          85,
        );
      }

      if (choice === "delivery") {
        if (!input.seller.businessProfile.deliveryEnabled) {
          return buildReply(
            language,
            {
              uz: "Hozir yetkazib berish yoqilmagan. Olib ketish variantini tanlashingiz mumkin.",
              ru: "Сейчас доставка не включена. Можно выбрать самовывоз.",
              en: "Delivery is not enabled right now. You can choose pickup instead.",
            },
            "delivery",
            "ask_question",
          );
        }

        await updateDraft(input.customer.id, {
          currentStep: "WAITING_LOCATION",
          deliveryType: "delivery",
          stateExpiresAt: getExpiryDate(),
        });

        return buildReply(
          language,
          {
            uz: "Manzilni yozing yoki lokatsiya yuboring.",
            ru: "Напишите адрес или отправьте геолокацию.",
            en: "Please send your address or share your location.",
          },
          "delivery",
          "collect_contact",
          "hot",
          88,
        );
      }

      if (!input.seller.businessProfile.pickupEnabled) {
        return buildReply(
          language,
          {
            uz: "Olib ketish hozir mavjud emas. Yetkazib berishni tanlashingiz mumkin.",
            ru: "Самовывоз сейчас недоступен. Вы можете выбрать доставку.",
            en: "Pickup is not available right now. You can choose delivery.",
          },
          "delivery",
          "ask_question",
        );
      }

      const mapLink = buildMapLink(input.seller.businessProfile);

      await updateDraft(input.customer.id, {
        currentStep: "WAITING_PICKUP_TIME",
        deliveryType: "pickup",
        stateExpiresAt: getExpiryDate(),
      });

      return buildReply(
        language,
        {
          uz: `Olib ketish manzili: ${input.seller.businessProfile.storeAddress ?? input.seller.businessProfile.address ?? "kiritilmagan"}.\nIsh vaqti: ${input.seller.businessProfile.workingHours ?? "kiritilmagan"}.\n${mapLink ? `Xarita: ${mapLink}\n` : ""}Qaysi vaqtda olib ketasiz?`,
          ru: `Адрес самовывоза: ${input.seller.businessProfile.storeAddress ?? input.seller.businessProfile.address ?? "не указан"}.\nВремя работы: ${input.seller.businessProfile.workingHours ?? "не указано"}.\n${mapLink ? `Карта: ${mapLink}\n` : ""}Во сколько вам удобно забрать заказ?`,
          en: `Pickup address: ${input.seller.businessProfile.storeAddress ?? input.seller.businessProfile.address ?? "not set"}.\nWorking hours: ${input.seller.businessProfile.workingHours ?? "not set"}.\n${mapLink ? `Map: ${mapLink}\n` : ""}What pickup time works for you?`,
        },
        "order",
        "collect_contact",
        "hot",
        88,
      );
    }

    if (draft.currentStep === "WAITING_LOCATION" && draft.deliveryType === "delivery") {
      const address =
        input.body.location ??
        (input.body.locationLat !== undefined && input.body.locationLng !== undefined
          ? `${input.body.locationLat}, ${input.body.locationLng}`
          : message);

      await updateDraft(input.customer.id, {
        customerAddress: address,
        customerLocationLat:
          input.body.locationLat !== undefined ? new Prisma.Decimal(input.body.locationLat) : undefined,
        customerLocationLng:
          input.body.locationLng !== undefined ? new Prisma.Decimal(input.body.locationLng) : undefined,
        currentStep: "WAITING_PHONE",
        stateExpiresAt: getExpiryDate(),
      });

      return buildReply(
        language,
        {
          uz: "Buyurtma uchun telefon raqamingizni yuboring.",
          ru: "Отправьте ваш номер телефона для заказа.",
          en: "Please send your phone number for the order.",
        },
        "order",
        "collect_contact",
        "hot",
        90,
      );
    }

    if (draft.currentStep === "WAITING_PHONE") {
      const providedPhone = input.body.phone ?? (looksLikePhone(message) ? message : undefined);

      if (!providedPhone) {
        return buildReply(
          language,
          {
            uz: "Telefon raqamingizni yuboring, shundan keyin buyurtmani tasdiqlaymiz.",
            ru: "Отправьте номер телефона, после этого подтвердим заказ.",
            en: "Please send your phone number, then we will confirm the order.",
          },
          "order",
          "collect_contact",
          "hot",
          90,
        );
      }

      await prisma.customer.update({
        where: { id: input.customer.id },
        data: { phone: providedPhone },
      });

      return prepareConfirmation({
        customerId: input.customer.id,
        seller: input.seller,
        language,
        draft: {
          productNames: draft.productNames,
          subtotal: draft.subtotal,
          deliveryType: "delivery",
          customerAddress: draft.customerAddress,
          customerLocationLat: draft.customerLocationLat ? Number(draft.customerLocationLat) : undefined,
          customerLocationLng: draft.customerLocationLng ? Number(draft.customerLocationLng) : undefined,
        },
      });
    }

    if (draft.currentStep === "WAITING_PICKUP_TIME") {
      return prepareConfirmation({
        customerId: input.customer.id,
        seller: input.seller,
        language,
        draft: {
          productNames: draft.productNames,
          subtotal: draft.subtotal,
          deliveryType: "pickup",
          pickupTime: message,
        },
      });
    }

    if (draft.currentStep === "WAITING_CONFIRMATION") {
      if (intent !== "ORDER_CONFIRMATION") {
        await clearOrderDraft(input.customer.id);
        return buildReply(
          language,
          {
            uz: "Mayli, joriy buyurtmani yopdim. Xohlasangiz boshqa variantni ko'rib chiqamiz.",
            ru: "Хорошо, я закрыл текущий заказ. Если хотите, можем посмотреть другой вариант.",
            en: "Alright, I closed the current order. If you want, we can look at another option.",
          },
          "random",
          "ask_question",
        );
      }

      await updateDraft(input.customer.id, {
        currentStep: "WAITING_PAYMENT",
        stateExpiresAt: getExpiryDate(),
      });

      return buildReply(
        language,
        {
          uz: "To'lovni qanday qilasiz?\n- naqd\n- karta\n- bank o'tkazma",
          ru: "Как будете оплачивать?\n- наличными\n- карта\n- банковский перевод",
          en: "How would you like to pay?\n- cash\n- card\n- bank transfer",
        },
        "order",
        "collect_contact",
        "hot",
        92,
      );
    }

    if (draft.currentStep === "WAITING_PAYMENT") {
      const paymentMethod = parsePaymentMethod(message);
      if (!paymentMethod) {
        return buildReply(
          language,
          {
            uz: "To'lov usulini tanlang: naqd, karta yoki bank o'tkazma.",
            ru: "Выберите способ оплаты: наличные, карта или банковский перевод.",
            en: "Please choose a payment method: cash, card, or bank transfer.",
          },
          "order",
          "collect_contact",
          "hot",
          92,
        );
      }

      return finalizeDraftOrder({
        customerId: input.customer.id,
        seller: input.seller,
        language,
        paymentMethod,
      });
    }
  }

  if (intent !== "ORDER_INTENT" && intent !== "ORDER_CONFIRMATION") {
    return null;
  }

  const recentRecommended = await getLatestRecommendedProducts(input.seller.id, input.customer.id);
  const matchedProducts = await resolveOrderProducts({
    seller: input.seller,
    customerId: input.customer.id,
    message,
  });

  if (matchedProducts.length === 0) {
    if (recentRecommended.length > 1) {
      return buildProductChoiceReply(language, recentRecommended);
    }

    return buildReply(
      language,
      {
        uz: "Qaysi mahsulotni olmoqchi ekaningizni aniq yozing. Masalan: AirPods Pro 2 olmoqchiman.",
        ru: "Уточните, какой именно товар хотите купить. Например: хочу AirPods Pro 2.",
        en: "Please tell me exactly which product you want to buy. For example: I want AirPods Pro 2.",
      },
      "product_search",
      "ask_question",
      "warm",
      60,
    );
  }

  const subtotal = matchedProducts.reduce((sum, product) => sum.add(product.price), new Prisma.Decimal(0));

  await createOrReplaceOrderDraft({
    sellerId: input.seller.id,
    customerId: input.customer.id,
    language,
    productNames: matchedProducts.map((product) => product.name),
    subtotal,
    currentStep: "WAITING_PRODUCT_CONFIRMATION",
    stateExpiresAt: getExpiryDate(),
  });

  if (intent === "ORDER_CONFIRMATION") {
    await updateDraft(input.customer.id, {
      currentStep: "WAITING_DELIVERY_METHOD",
      stateExpiresAt: getExpiryDate(),
    });

    return buildReply(
      language,
      {
        uz: buildDeliveryChoicePrompt(language, input.seller.businessProfile),
        ru: buildDeliveryChoicePrompt(language, input.seller.businessProfile),
        en: buildDeliveryChoicePrompt(language, input.seller.businessProfile),
      },
      "order",
      "collect_contact",
      "hot",
      85,
    );
  }

  return buildOrderDraftCreatedReply(language, matchedProducts.map((product) => product.name));
}
