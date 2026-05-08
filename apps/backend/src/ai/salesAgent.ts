import { Product } from "@prisma/client";
import { aiSalesResponseSchema, type AiSalesResponse, type CustomerIntent, type LeadStatus } from "@sellora/shared";
import { env } from "../config/env";
import { logger } from "../lib/logger";
import { aiClient } from "./aiClient";
import { buildSalesAgentSystemPrompt } from "./systemPrompt";

type SalesAgentInput = {
  sellerProfile: {
    businessName: string;
    businessCategory: string;
    deliveryInfo?: string | null;
    location?: string | null;
    workingHours?: string | null;
    paymentInfo?: string | null;
    salesTone?: string | null;
    discounts?: string | null;
  };
  products: Product[];
  faqs: Array<{ question: string; answer: string; category?: string | null }>;
  customerMessage: string;
};

type Language = "uz" | "ru" | "en";

const categoryAliases: Record<string, string[]> = {
  electronics: ["electronics", "elektronika", "telefon", "smartfon", "phone", "airpods", "airpod", "watch", "soat", "noutbuk", "laptop", "kompyuter", "planshet", "tablet"],
  accessories: ["aksessuar", "accessory", "charger", "zaryad", "power bank", "case", "g'ilof", "chexol", "cable", "adapter"],
  clothing: ["kiyim", "clothing", "futbolka", "t-shirt", "hoodie", "ko'ylak", "shim", "kurtka", "sneakers", "krossovka", "oyoq kiyim", "oyoq kiyimi"],
  "home goods": ["uy", "home", "kitchen", "oshxona", "dekor", "blanket", "pillow", "home goods"],
};

const UZBEK_PATTERN =
  /\b(salom|assalom|kerak|bormi|qancha|narx|yetkazib|buyurtma|olmoqchiman|qidiryapman|maqsad|byudjet|qanaqa|qanday|nima bor|nimalar bor|boshqa|oyoq kiyim|kompyuter|noutbuk|telefon|alooo|tushun|yozebman|bulardan)\b/i;

const ENGLISH_PATTERN =
  /\b(hello|hi|price|delivery|order|product|products|need|looking for|what do you have|show me|catalog)\b/i;

const CATALOG_PATTERN =
  /\b(qanaqa mahsulot|qanaqa mahsulotlar|qanday mahsulot|qanday mahsulotlar|nimalar bor|nima bor|assortiment|catalog|katalog|what products|what do you have|show products|show catalog|какие товары|что есть)\b/i;

const MORE_OPTIONS_PATTERN =
  /\b(bulardan boshqa|bundan boshqa|yana nima bor|boshqa variant|more options|what else|ещё варианты|другое)\b/i;

const ORDER_TRIGGER_PATTERN =
  /\b(olmoqchiman|zakaz qilaman|buyurtma beraman|bering|оформим|закажу|беру|i want to order|place order)\b/i;

function detectLanguage(message: string): Language {
  if (/[а-яё]/i.test(message)) {
    return "ru";
  }

  if (ENGLISH_PATTERN.test(message)) {
    return "en";
  }

  if (UZBEK_PATTERN.test(message)) {
    return "uz";
  }

  return "uz";
}

function normalize(text: string) {
  return text.toLowerCase().trim();
}

function detectIntent(message: string): CustomerIntent {
  const normalized = normalize(message);

  if (/^\/start\b/i.test(normalized) || /\b(salom|assalom|hello|hi|привет)\b/i.test(normalized)) {
    return "greeting";
  }

  if (CATALOG_PATTERN.test(normalized) || MORE_OPTIONS_PATTERN.test(normalized)) {
    return "product_search";
  }

  if (ORDER_TRIGGER_PATTERN.test(normalized)) {
    return "order";
  }

  if (/(qancha|narx|price|сколько|цена)/i.test(normalized)) {
    return "price_check";
  }

  if (/(yetkazib|delivery|доставка|olib ket|pickup|самовывоз)/i.test(normalized)) {
    return "delivery";
  }

  if (/(qaysi biri|solishtir|compare|vs|лучше|сравни)/i.test(normalized)) {
    return "comparison";
  }

  if (/(bormi|mavjud|есть|available|kerak|qidiryapman|ищу|kompyuter|noutbuk|telefon|airpods|charger|oyoq kiyim|krossovka)/i.test(normalized)) {
    return "product_search";
  }

  return "question";
}

function parseJsonObject(content: string) {
  const trimmed = content.trim();

  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return JSON.parse(trimmed);
  }

  const jsonBlockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (jsonBlockMatch?.[1]) {
    return JSON.parse(jsonBlockMatch[1].trim());
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
  }

  throw new Error("AI response did not contain a JSON object");
}

function buildMeta(intent: CustomerIntent, leadScore: number, leadStatus: LeadStatus, summary: string) {
  return {
    lead_score: leadScore,
    lead_status: leadStatus,
    customer_intent: intent,
    summary,
  };
}

function matchProducts(message: string, products: Product[]) {
  const normalized = normalize(message);
  const asksForComputers = /\b(kompyuter|computer|noutbuk|laptop)\b/i.test(normalized);
  const asksForPhones = /\b(telefon|phone|smartfon)\b/i.test(normalized);
  const asksForShoes = /\b(oyoq kiyim|oyoq kiyimi|krossovka|sneakers)\b/i.test(normalized);

  return products
    .map((product) => {
      let score = 0;
      const name = product.name.toLowerCase();
      const category = product.category.toLowerCase();
      const tags = product.tags.map((tag) => tag.toLowerCase());

      if (normalized.includes(name)) {
        score += 7;
      }

      if (normalized.includes(category)) {
        score += 5;
      }

      if (tags.some((tag) => normalized.includes(tag))) {
        score += 4;
      }

      if (asksForComputers) {
        if (/\b(laptop|noutbuk|notebook|computer|pc)\b/i.test(`${name} ${tags.join(" ")}`)) {
          score += 8;
        } else {
          score -= 3;
        }
      }

      if (asksForPhones) {
        if (/\b(phone|telefon|smartphone|iphone)\b/i.test(`${name} ${tags.join(" ")}`)) {
          score += 8;
        } else {
          score -= 2;
        }
      }

      if (asksForShoes) {
        if (/\b(shoe|sneaker|krossovka|oyoq)\b/i.test(`${name} ${category} ${tags.join(" ")}`)) {
          score += 8;
        } else {
          score -= 3;
        }
      }

      for (const aliases of Object.values(categoryAliases)) {
        if (
          aliases.some((alias) => normalized.includes(alias)) &&
          aliases.some(
            (alias) =>
              name.includes(alias) ||
              category.includes(alias) ||
              tags.some((tag) => tag.includes(alias)),
          )
        ) {
          score += 4;
        }
      }

      return { product, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      return Number(left.product.price) - Number(right.product.price);
    })
    .map((entry) => entry.product);
}

function findRequestedCategory(message: string) {
  const normalized = normalize(message);

  for (const [category, aliases] of Object.entries(categoryAliases)) {
    if (aliases.some((alias) => normalized.includes(alias))) {
      return category;
    }
  }

  return null;
}

function uniqueProducts(products: Product[]) {
  const seen = new Set<string>();
  return products.filter((product) => {
    if (seen.has(product.id)) {
      return false;
    }

    seen.add(product.id);
    return true;
  });
}

function selectRecommendationTiers(products: Product[]) {
  const unique = uniqueProducts(products).sort((left, right) => Number(left.price) - Number(right.price));

  if (unique.length === 0) {
    return [];
  }

  const budget = unique[0];
  const premium = unique[unique.length - 1];
  const best =
    unique.find((product) => product.bestseller && product.id !== budget.id && product.id !== premium.id) ??
    unique[Math.floor(unique.length / 2)] ??
    budget;

  return uniqueProducts([budget, best, premium]).slice(0, 3);
}

function buildGreetingResponse(language: Language, businessName: string): AiSalesResponse {
  const reply =
    language === "ru"
      ? `Здравствуйте! Добро пожаловать в ${businessName}. Какой товар вы ищете, для какой цели и примерно на какой бюджет?`
      : language === "en"
        ? `Hi! Welcome to ${businessName}. What kind of product do you need, what will you use it for, and what is your approximate budget?`
        : `Assalomu alaykum! ${businessName}ga xush kelibsiz. Qaysi turdagi mahsulot qidiryapsiz, qanday maqsadda ishlatmoqchisiz va byudjetingiz taxminan qancha?`;

  return {
    reply,
    recommended_products: [],
    next_action: "ask_question",
    ...buildMeta("greeting", 10, "cold", "Customer started the conversation."),
  };
}

function buildClarifyingQuestion(language: Language): AiSalesResponse {
  const reply =
    language === "ru"
      ? "Какой именно товар нужен, для какой цели и на какой примерно бюджет? Так я предложу самые подходящие варианты."
      : language === "en"
        ? "What exact product do you need, what will you use it for, and what is your approximate budget? That will help me suggest the best options."
        : "Qanday mahsulot kerakligini, qanday maqsadda ishlatmoqchi ekaningizni va byudjetingizni yozsangiz, sizga eng mos variantlarni tavsiya qilaman.";

  return {
    reply,
    recommended_products: [],
    next_action: "ask_question",
    ...buildMeta("question", 20, "cold", "Asked clarifying questions about need and budget."),
  };
}

function buildCatalogOverview(language: Language, products: Product[]): AiSalesResponse {
  const categoryMap = new Map<string, Product[]>();

  for (const product of products.filter((item) => item.stockStatus === "in_stock")) {
    const bucket = categoryMap.get(product.category) ?? [];
    bucket.push(product);
    categoryMap.set(product.category, bucket);
  }

  const categories = [...categoryMap.entries()].slice(0, 4);
  const lines =
    language === "ru"
      ? ["У нас сейчас есть такие категории товаров:"]
      : language === "en"
        ? ["These product categories are available right now:"]
        : ["Hozir bizda quyidagi mahsulot turlari bor:"];

  for (const [category, items] of categories) {
    const examples = items.slice(0, 4).map((product) => product.name).join(", ");
    lines.push(`${category}: ${examples}`);
  }

  lines.push(
    language === "ru"
      ? "Qaysi yo'nalish sizga yaqinroq?"
      : language === "en"
        ? "Which category is closer to what you need?"
        : "Sizga qaysi yo'nalish yaqinroq?",
  );

  return {
    reply: lines.join("\n"),
    recommended_products: categories.flatMap(([, items]) => items.slice(0, 1).map((product) => product.name)).slice(0, 3),
    next_action: "ask_question",
    ...buildMeta("product_search", 35, "cold", "Shared a general overview of available product categories."),
  };
}

function buildUnavailableResponse(language: Language, products: Product[], requestedCategory: string | null): AiSalesResponse {
  const availableCategories = [...new Set(products.map((product) => product.category))].slice(0, 4).join(", ");
  const categoryLabel = requestedCategory ?? (language === "uz" ? "shu kategoriya" : language === "ru" ? "эта категория" : "that category");

  const reply =
    language === "ru"
      ? `${categoryLabel} у нас сейчас нет. Но доступны такие направления: ${availableCategories}. Что из этого вам ближе?`
      : language === "en"
        ? `We do not have ${categoryLabel} right now. Available categories include ${availableCategories}. Which one is closer to what you need?`
        : `${categoryLabel} hozir bizda yo'q. Lekin quyidagi yo'nalishlar bor: ${availableCategories}. Shulardan qaysi biri sizga yaqinroq?`;

  return {
    reply,
    recommended_products: [],
    next_action: "ask_question",
    ...buildMeta("product_search", 20, "cold", "Customer asked for an unavailable category."),
  };
}

function buildTrustSnippet(language: Language, product: Product, faqs: SalesAgentInput["faqs"]) {
  const hasGuaranteeInfo = faqs.some((faq) => /kafolat|garanti|гарант|warranty/i.test(`${faq.question} ${faq.answer}`));

  if (language === "en") {
    if (product.bestseller) {
      return hasGuaranteeInfo
        ? "This is one of the more popular options, and there is also guarantee information available."
        : "This is one of the more popular options and customers usually choose it for reliable everyday use.";
    }

    return hasGuaranteeInfo
      ? "It is a practical option, and guarantee details can also be clarified."
      : "It is a practical option with a balanced mix of price and usability.";
  }

  if (language === "ru") {
    if (product.bestseller) {
      return hasGuaranteeInfo
        ? "Это один из самых популярных вариантов, и по нему также можно уточнить гарантию."
        : "Это один из самых популярных вариантов, его часто выбирают за удобство и надежность.";
    }

    return hasGuaranteeInfo
      ? "Это практичный вариант, и по нему можно дополнительно уточнить условия гарантии."
      : "Это практичный вариант с хорошим балансом цены и удобства.";
  }

  if (product.bestseller) {
    return hasGuaranteeInfo
      ? "Bu model eng ko'p sotiladigan variantlardan, kafolat bo'yicha ham ma'lumot bor."
      : "Bu model eng ko'p sotiladigan variantlardan, sifati yaxshi va kundalik ishlatishga qulay.";
  }

  return hasGuaranteeInfo
    ? "Bu variant amaliy va qulay, kafolat shartlari bo'lsa ham aniqlashtirib beramiz."
    : "Bu variant narx va qulaylik bo'yicha muvozanatli tanlov hisoblanadi.";
}

function formatProductLine(language: Language, label: "budget" | "best" | "premium", product: Product) {
  const labels =
    language === "en"
      ? { budget: "Budget option", best: "Best choice", premium: "Premium option" }
      : language === "ru"
        ? { budget: "Бюджетный вариант", best: "Лучший выбор", premium: "Премиум вариант" }
        : { budget: "Byudjet variant", best: "Eng yaxshi tanlov", premium: "Premium variant" };

  return `${labels[label]}: ${product.name} - ${product.price.toString()}. ${product.description}`;
}

function buildRecommendationResponse(language: Language, products: Product[], faqs: SalesAgentInput["faqs"], intent: CustomerIntent): AiSalesResponse {
  const [budget, best, premium] = selectRecommendationTiers(products);
  const picks = [budget, best, premium].filter((product): product is Product => Boolean(product));

  if (picks.length === 0) {
    return buildClarifyingQuestion(language);
  }

  const lines: string[] = [
    language === "en"
      ? "I found a few suitable options for you:"
      : language === "ru"
        ? "Подобрал для вас несколько подходящих вариантов:"
        : "Sizga mos bir nechta variant topdim:",
  ];

  if (budget) {
    lines.push(formatProductLine(language, "budget", budget));
  }

  if (best && best.id !== budget?.id) {
    lines.push(formatProductLine(language, "best", best));
  }

  if (premium && premium.id !== best?.id && premium.id !== budget?.id) {
    lines.push(formatProductLine(language, "premium", premium));
  }

  lines.push(buildTrustSnippet(language, best ?? budget ?? premium!, faqs));
  lines.push(
    language === "en"
      ? "If you want, I can help choose the most suitable one or prepare the order after you pick."
      : language === "ru"
        ? "Если хотите, помогу выбрать самый подходящий вариант или перейдем к заказу после вашего выбора."
        : "Xohlasangiz, eng mosini birga tanlab beraman yoki tanlaganingizdan keyin buyurtmaga o'tamiz.",
  );
  lines.push(
    language === "en"
      ? "Which option feels closer to what you need?"
      : language === "ru"
        ? "Какой вариант вам ближе?"
        : "Qaysi variant sizga yaqinroq ko'rindi?",
  );

  return {
    reply: lines.join("\n"),
    recommended_products: picks.map((product) => product.name),
    next_action: intent === "price_check" ? "close_sale" : "recommend_product",
    ...buildMeta(intent, intent === "price_check" ? 70 : 55, intent === "price_check" ? "warm" : "cold", `Recommended ${picks.map((product) => product.name).join(", ")}.`),
  };
}

function buildDeliveryResponse(language: Language, input: SalesAgentInput): AiSalesResponse {
  const deliveryInfo = input.sellerProfile.deliveryInfo ?? (language === "uz" ? "hozircha kiritilmagan" : language === "ru" ? "пока не указана" : "not available yet");
  const paymentInfo = input.sellerProfile.paymentInfo ?? (language === "uz" ? "hozircha kiritilmagan" : language === "ru" ? "пока не указаны" : "not available yet");

  const reply =
    language === "en"
      ? `Delivery details: ${deliveryInfo}. Payment methods: ${paymentInfo}. Which product are you interested in so I can suggest the right option?`
      : language === "ru"
        ? `Доставка: ${deliveryInfo}. Способы оплаты: ${paymentInfo}. Какой товар вас интересует, чтобы я сразу подсказал подходящий вариант?`
        : `Yetkazib berish bo'yicha: ${deliveryInfo}. To'lov usullari: ${paymentInfo}. Endi qaysi mahsulot qiziqtirayotganini yozsangiz, mos variantni aytaman.`;

  return {
    reply,
    recommended_products: [],
    next_action: "ask_question",
    ...buildMeta("delivery", 35, "cold", "Customer asked about delivery or payment."),
  };
}

function buildFallback(language: Language, products: Product[]): AiSalesResponse {
  const reply =
    language === "en"
      ? "Sorry, I did not fully understand. Please send the product name or your question, and I will help."
      : language === "ru"
        ? "Извините, я не до конца понял вас. Напишите название товара или ваш вопрос, и я помогу."
        : "Kechirasiz, sizni to'liq tushunmadim. Mahsulot nomi yoki savolingizni yozsangiz, yordam beraman.";

  return {
    reply,
    recommended_products: products.slice(0, 2).map((product) => product.name),
    next_action: "ask_question",
    ...buildMeta("unknown", 15, "cold", "Fallback response used."),
  };
}

async function askModel(input: SalesAgentInput): Promise<AiSalesResponse> {
  const prompt = buildSalesAgentSystemPrompt({
    business_name: input.sellerProfile.businessName,
    business_category: input.sellerProfile.businessCategory,
    products: input.products.map((product) => ({
      name: product.name,
      category: product.category,
      price: product.price.toString(),
      description: product.description,
      stock_status: product.stockStatus,
      tags: product.tags,
      bestseller: product.bestseller,
      discount: product.discount,
    })),
    prices: input.products.map((product) => ({
      name: product.name,
      price: product.price.toString(),
    })),
    FAQ: input.faqs,
    delivery_rules: input.sellerProfile.deliveryInfo ?? "Not available yet",
    location: input.sellerProfile.location ?? "Not available yet",
    working_hours: input.sellerProfile.workingHours ?? "Not available yet",
    payment_methods: input.sellerProfile.paymentInfo ?? "Not available yet",
    tone_of_voice: input.sellerProfile.salesTone ?? "friendly, concise, sales-focused",
    discounts: input.sellerProfile.discounts ?? "No discount information available",
    bestsellers: input.products.filter((product) => product.bestseller).map((product) => product.name),
  });

  const response = await aiClient.chat.completions.create({
    model: env.AI_MODEL,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: prompt },
      { role: "user", content: input.customerMessage },
    ],
    temperature: 0.35,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error("Empty AI provider response");
  }

  return aiSalesResponseSchema.parse(parseJsonObject(content));
}

export async function runSalesAgent(input: SalesAgentInput): Promise<AiSalesResponse> {
  const language = detectLanguage(input.customerMessage);
  const intent = detectIntent(input.customerMessage);
  const normalized = normalize(input.customerMessage);
  const rawMatchedProducts = matchProducts(input.customerMessage, input.products);
  const requestedCategory = findRequestedCategory(input.customerMessage);
  const asksForComputers = /\b(kompyuter|computer|noutbuk|laptop)\b/i.test(normalized);
  const asksForPhones = /\b(telefon|phone|smartfon|iphone)\b/i.test(normalized);
  const asksForShoes = /\b(oyoq kiyim|oyoq kiyimi|krossovka|sneakers)\b/i.test(normalized);
  const matchedProducts = rawMatchedProducts.filter((product) => {
    const haystack = `${product.name} ${product.category} ${product.tags.join(" ")}`.toLowerCase();

    if (asksForComputers) {
      return product.category.toLowerCase() === "electronics" && /\b(laptop|noutbuk|notebook|computer|pc)\b/i.test(haystack);
    }

    if (asksForPhones) {
      return /\b(phone|telefon|smartphone|iphone)\b/i.test(haystack);
    }

    if (asksForShoes) {
      return /\b(shoe|sneaker|krossovka|oyoq)\b/i.test(haystack);
    }

    return true;
  });

  if (intent === "greeting") {
    return buildGreetingResponse(language, input.sellerProfile.businessName);
  }

  if (CATALOG_PATTERN.test(normalized) || MORE_OPTIONS_PATTERN.test(normalized) || /qanaqa|nima bor|nimalar bor/.test(normalized)) {
    return buildCatalogOverview(language, input.products);
  }

  if (intent === "delivery") {
    return buildDeliveryResponse(language, input);
  }

  if (matchedProducts.length > 0) {
    return buildRecommendationResponse(language, matchedProducts, input.faqs, intent);
  }

  if (requestedCategory) {
    return buildUnavailableResponse(language, input.products, requestedCategory);
  }

  if (intent === "question" || intent === "comparison" || intent === "price_check") {
    try {
      const aiResponse = await askModel(input);
      if (detectLanguage(aiResponse.reply) !== language && language === "uz") {
        return buildFallback(language, input.products);
      }
      return aiResponse;
    } catch (error) {
      logger.error({ error, customerMessage: input.customerMessage }, "AI sales agent model response failed");
      return buildFallback(language, input.products);
    }
  }

  return buildFallback(language, input.products);
}
