import { Prisma, type Product } from "@prisma/client";
import type { AiSalesResponse } from "@sellora/shared";
import type { Language, SalesEngineResponse, SalesIntent, Session } from "./types";

function toCustomerIntent(intent: SalesIntent): AiSalesResponse["customer_intent"] {
  switch (intent) {
    case "GREETING":
    case "SMALL_TALK":
      return "greeting";
    case "CATALOG":
    case "UNAVAILABLE_CATEGORY":
    case "PRODUCT_SEARCH":
      return "product_search";
    case "ORDER_INTENT":
      return "order";
    case "PAYMENT_QUERY":
      return "question";
    case "DELIVERY_QUERY":
      return "delivery";
    default:
      return "unknown";
  }
}

function defaultLeadScore(intent: SalesIntent) {
  switch (intent) {
    case "GREETING":
      return 10;
    case "PRODUCT_SEARCH":
      return 55;
    case "ORDER_INTENT":
      return 88;
    case "PAYMENT_QUERY":
      return 72;
    case "DELIVERY_QUERY":
      return 45;
    default:
      return 15;
  }
}

function defaultLeadStatus(intent: SalesIntent): AiSalesResponse["lead_status"] {
  switch (intent) {
    case "ORDER_INTENT":
      return "hot";
    case "PRODUCT_SEARCH":
    case "PAYMENT_QUERY":
      return "warm";
    default:
      return "cold";
  }
}

export function buildResponse(input: {
  reply: string;
  intent: SalesIntent;
  language: Language;
  category?: string;
  products?: Product[];
  summary?: string;
  leadScore?: number;
  leadStatus?: AiSalesResponse["lead_status"];
  nextAction?: AiSalesResponse["next_action"];
}) {
  return {
    reply: input.reply,
    intent: input.intent,
    category: input.category,
    products: input.products,
    recommended_products: input.products?.map((product) => product.name) ?? [],
    lead_score: input.leadScore ?? defaultLeadScore(input.intent),
    lead_status: input.leadStatus ?? defaultLeadStatus(input.intent),
    customer_intent: toCustomerIntent(input.intent),
    next_action: input.nextAction ?? "ask_question",
    summary: input.summary ?? input.reply,
  } satisfies SalesEngineResponse;
}

export function generateGreetingResponse(language: Language) {
  const reply =
    language === "ru"
      ? "Zdravstvuyte. Da, slushayu. Kakoy tovar nuzhen? Esli hotite, mogu srazu pokazat dostupnye kategorii."
      : language === "en"
        ? "Hello. Yes, I am here. What product are you looking for? If you want, I can also show the available categories."
        : "Assalomu alaykum. Ha, eshitaman. Qanday mahsulot kerak edi? Xohlasangiz, mavjud turlarni ham ko'rsatib beraman.";

  return buildResponse({
    reply,
    intent: "GREETING",
    language,
    nextAction: "ask_question",
  });
}

export function generateSmallTalkResponse(language: Language, variant: "warm" | "prompt" = "warm") {
  const reply =
    language === "en"
      ? variant === "warm"
        ? "I am good, thank you. What product were you looking for?"
        : "Yes, I am here. Shall I show you the catalog or are you looking for a specific product?"
      : variant === "warm"
        ? "Yaxshi, rahmat. Sizga qanday mahsulot kerak edi?"
        : "Ha, eshitaman. Katalogni ko'rsatib beraymi yoki aniq mahsulot qidiryapsizmi?";

  return buildResponse({
    reply,
    intent: "SMALL_TALK",
    language,
    nextAction: "ask_question",
    leadScore: 15,
    leadStatus: "cold",
  });
}

export function generateCatalogResponse(input: {
  language: Language;
  categories: Array<{ label: string; example?: string }>;
}) {
  const intro =
    input.language === "ru"
      ? "U nas seychas est neskolko napravleniy:"
      : input.language === "en"
        ? "We currently have a few product directions:"
        : "Bizda bir nechta yo'nalish bor:";

  const lines = [intro];

  input.categories.forEach((category) => {
    lines.push(category.example ? `• ${category.label} - ${category.example}` : `• ${category.label}`);
  });

  lines.push(
    input.language === "ru"
      ? "Kakoe napravlenie smotrim snachala?"
      : input.language === "en"
        ? "Which one shall we look at first?"
        : "Qaysi birini ko'raylik?",
  );

  return buildResponse({
    reply: lines.join("\n"),
    intent: "CATALOG",
    language: input.language,
    nextAction: "ask_question",
    leadScore: 35,
    leadStatus: "cold",
  });
}

export function generateClarifyingQuestion(input: {
  language: Language;
  category?: string;
}) {
  if (input.category === "shoes") {
    const reply =
      input.language === "ru"
        ? "Ponyal. Obuv nuzhna muzhskaya ili zhenskaya? I bolshe dlya sporta ili na kazhdyy den?"
        : input.language === "en"
          ? "Got it. Is the footwear for men or women? And do you want it more for sport or everyday use?"
          : "Tushundim. Oyoq kiyim erkaklar uchunmi yoki ayollar uchun? Sport uchunmi yoki kundalik?";

    return buildResponse({
      reply,
      intent: "PRODUCT_SEARCH",
      language: input.language,
      category: input.category,
      nextAction: "ask_question",
      leadScore: 45,
      leadStatus: "warm",
    });
  }

  const reply =
    input.language === "ru"
      ? "Aniqroq tavsiya qilish uchun ayting, sizga ko'proq narx muhimmi, uslubmi yoki aniq modelmi?"
      : input.language === "en"
        ? "To suggest better options, tell me what matters more to you: price, style, or a specific model?"
        : "Aniqroq tavsiya qilishim uchun aytingchi, sizga ko'proq narx muhimmi, uslubmi yoki aniq model kerakmi?";

  return buildResponse({
    reply,
    intent: "PRODUCT_SEARCH",
    language: input.language,
    category: input.category,
    nextAction: "ask_question",
    leadScore: 40,
    leadStatus: "warm",
  });
}

export function generateProductResponse(products: Product[], session: Session, language: Language) {
  const lines = [
    language === "ru"
      ? session.preferences?.length
        ? `Ponyal. S uchyotom "${session.preferences.join(", ")}" est podkhodyashchie varianty.`
        : "Ponyal vas. Est podkhodyashchie varianty."
      : language === "en"
        ? session.preferences?.length
          ? `Got it. I found options that fit what you asked for, including ${session.preferences.join(", ")}.`
          : "I found options that match what you asked for."
        : session.preferences?.length
          ? `Demak, sizga ${session.preferences.join(", ")} tomonga yaqin variant kerak ekan. Mos variantlar bor.`
          : "Siz aytgan narsaga mos variantlar bor.",
  ];

  lines.push(language === "uz" ? "Masalan:" : language === "en" ? "For example:" : "Naprimer:");

  products.forEach((product, index) => {
    lines.push(`${index + 1}. ${product.name} - ${Number(product.price).toLocaleString("en-US")}`);
    lines.push(product.description);
  });

  lines.push(
    language === "ru"
      ? `Bu modellardan ayniqsa ${products[0]?.name ?? "shu model"} ko'p olinadi.`
      : language === "en"
        ? `${products[0]?.name ?? "This model"} is one of the options customers choose more often.`
        : `Bu modellardan ayniqsa ${products[0]?.name ?? "shu model"} ko'p olinadi.`,
  );
  lines.push(
    language === "ru"
      ? "Qaysi biri sizga yoqdi?"
      : language === "en"
        ? "Which one do you like?"
        : "Qaysi biri sizga yoqdi?",
  );

  return buildResponse({
    reply: lines.join("\n"),
    intent: "PRODUCT_SEARCH",
    language,
    category: session.lastCategory,
    products,
    nextAction: "recommend_product",
  });
}

export function generateUnavailableCategoryResponse(category: string, language: Language) {
  const reply =
    language === "ru"
      ? `${category} bo'yicha hozir mahsulot topilmadi. Mavjud bo'limlarni ko'rsatib beraymi?`
      : language === "en"
        ? `There are no products in ${category} right now. I can show the available categories if you want.`
        : `${category} bo'yicha hozir mahsulot topilmadi. Mavjud bo'limlarni ko'rsatib beraymi?`;

  return buildResponse({
    reply,
    intent: "UNAVAILABLE_CATEGORY",
    language,
    category,
    products: [],
    nextAction: "ask_question",
    leadScore: 25,
    leadStatus: "cold",
  });
}

export function generatePaymentQueryResponse(language: Language) {
  const reply =
    language === "ru"
      ? "Seichas proveru.\nEsli chek est, mozhno otpravit."
      : language === "en"
        ? "I will check now.\nIf you already paid, you can send the receipt."
        : "Hozir tekshirib ko'raman.\nAgar chek bo'lsa, yuborishingiz mumkin.";

  return buildResponse({
    reply,
    intent: "PAYMENT_QUERY",
    language,
    nextAction: "ask_question",
  });
}

export function generateDeliveryReply(input: {
  language: Language;
  deliveryInfo?: string | null;
  paymentInfo?: string | null;
}) {
  const deliveryInfo =
    input.deliveryInfo ??
    (input.language === "ru"
      ? "ma'lumot hozircha mavjud emas"
      : input.language === "en"
        ? "details are not available yet"
        : "ma'lumot hozircha mavjud emas");

  const paymentInfo =
    input.paymentInfo ??
    (input.language === "ru"
      ? "ma'lumot hozircha mavjud emas"
      : input.language === "en"
        ? "details are not available yet"
        : "ma'lumot hozircha mavjud emas");

  const reply =
    input.language === "ru"
      ? `Po dostavke shunday: ${deliveryInfo}\nPo oplate: ${paymentInfo}\nQaysi mahsulot bo'yicha ko'rib beray?`
      : input.language === "en"
        ? `Here is how delivery works: ${deliveryInfo}\nPayment: ${paymentInfo}\nWhich product would you like me to help with?`
        : `Yetkazib berish bo'yicha: ${deliveryInfo}\nTo'lov bo'yicha: ${paymentInfo}\nQaysi mahsulot bo'yicha ko'rib beray?`;

  return buildResponse({
    reply,
    intent: "DELIVERY_QUERY",
    language: input.language,
    nextAction: "ask_question",
  });
}

export function generateSmartFallback(language: Language) {
  const reply =
    language === "ru"
      ? "Tochnee tushunishim uchun aniqlashtirib yuborasizmi? Masalan, qaysi turdagi mahsulot kerak?"
      : language === "en"
        ? "Let me understand you correctly. Could you clarify what kind of product you need?"
        : "To'g'ri tushunishim uchun aniqlashtirib bera olasizmi?\nMasalan, qaysi turdagi mahsulot kerak?";

  return buildResponse({
    reply,
    intent: "UNKNOWN",
    language,
    nextAction: "ask_question",
  });
}

export function generateRepeatAwareFallback(language: Language) {
  const reply =
    language === "en"
      ? "I will not repeat the same line. Let me show you the available categories."
      : "Men bitta gapni qaytarib qo'ymay, sizga katalogni ko'rsataman.";

  return buildResponse({
    reply,
    intent: "CATALOG",
    language,
    nextAction: "ask_question",
    leadScore: 20,
    leadStatus: "cold",
  });
}

export function generateRepeatApology(language: Language) {
  const reply =
    language === "en"
      ? "You are right, that started repeating. Let me show you the available categories."
      : "Kechirasiz, haqiqatdan takrorlanib ketdi. Keling, men sizga mavjud bo'limlarni ko'rsataman:";

  return buildResponse({
    reply,
    intent: "CATALOG",
    language,
    nextAction: "ask_question",
    leadScore: 20,
    leadStatus: "cold",
  });
}

export function generateOrderSummary(input: {
  language: Language;
  product: Product;
  deliveryType: "pickup" | "delivery";
  deliveryAddress?: string;
  deliveryFee: Prisma.Decimal;
  paymentPrompt?: boolean;
}) {
  const total = new Prisma.Decimal(input.product.price).add(input.deliveryFee);
  const lines =
    input.language === "ru"
      ? [
          `Mahsulot: ${input.product.name}`,
          `Narxi: ${Number(input.product.price).toLocaleString("en-US")}`,
          `Olish turi: ${input.deliveryType === "delivery" ? "yetkazib berish" : "olib ketish"}`,
          `Yetkazib berish: ${input.deliveryFee.toString()}`,
          `Jami: ${total.toString()}`,
          input.deliveryAddress ? `Manzil: ${input.deliveryAddress}` : null,
        ]
      : input.language === "en"
        ? [
            `Product: ${input.product.name}`,
            `Price: ${Number(input.product.price).toLocaleString("en-US")}`,
            `Delivery type: ${input.deliveryType}`,
            `Delivery fee: ${input.deliveryFee.toString()}`,
            `Total: ${total.toString()}`,
            input.deliveryAddress ? `Address: ${input.deliveryAddress}` : null,
          ]
        : [
            `Mahsulot: ${input.product.name}`,
            `Narxi: ${Number(input.product.price).toLocaleString("en-US")}`,
            `Olish turi: ${input.deliveryType === "delivery" ? "yetkazib berish" : "olib ketish"}`,
            `Yetkazib berish: ${input.deliveryFee.toString()}`,
            `Jami: ${total.toString()}`,
            input.deliveryAddress ? `Manzil: ${input.deliveryAddress}` : null,
          ];

  if (input.paymentPrompt) {
    lines.push(
      input.language === "en"
        ? "How would you like to pay: cash, card, or bank transfer?"
        : "To'lovni qanday qilasiz: naqd, karta yoki bank o'tkazma?",
    );
  }

  return lines.filter(Boolean).join("\n");
}
