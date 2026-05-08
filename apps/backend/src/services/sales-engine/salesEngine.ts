import type { Customer, Product } from "@prisma/client";
import type { AiSalesResponse } from "@sellora/shared";
import { clearOrderDraft } from "../order.service";
import { generateResponse as generateGeminiResponse } from "../ai/geminiService";
import type { SellerProfileContext } from "../ai/types";
import { buildCatalog, catalogLabels } from "./catalogService";
import { extractEntities, localizeCategoryName } from "./entityExtractor";
import { detectLanguage, normalizeText, type SupportedLanguage } from "./languageDetector";
import { classifyIntent, type EngineIntent } from "./intentClassifier";
import { handleOrderState } from "./orderStateMachine";
import { matchProducts } from "./productMatcher";
import { buildLocalReply, buildPlan, type ResponsePlan } from "./responseBuilder";
import { sessionStore } from "./sessionStore";

type SellerContext = {
  id: string;
  products: Product[];
  faqs: Array<{ question: string; answer: string; category?: string | null }>;
  businessProfile: SellerProfileContext & { salesTone?: string | null; welcomeMessage?: string | null };
  botConfig?: { welcomeMessage?: string | null } | null;
};

type InboundBody = {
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

export type SalesEngineReply = AiSalesResponse & {
  intent: EngineIntent;
  category?: string;
  products?: Product[];
};

function toApiResponse(plan: ResponsePlan, reply: string): SalesEngineReply {
  return {
    reply,
    intent: plan.intent,
    category: plan.category,
    products: plan.products,
    recommended_products: plan.products.map((product) => product.name),
    lead_score: plan.leadScore,
    lead_status: plan.leadStatus,
    customer_intent: plan.customerIntent,
    next_action: plan.nextAction,
    summary: plan.context,
  };
}

async function humanizeReply(input: {
  plan: ResponsePlan;
  userMessage: string;
  seller: SellerContext;
  session: ReturnType<typeof sessionStore.getOrCreate>;
}) {
  const { plan, userMessage, seller, session } = input;
  try {
    const reply = await generateGeminiResponse({
      language: plan.language,
      intent: plan.intent,
      category: plan.category,
      routeBranch: plan.routeBranch,
      sellerId: seller.id,
      sellerInfo: {
        businessName: seller.businessProfile.businessName,
        deliveryInfo: seller.businessProfile.deliveryInfo,
        paymentInfo: seller.businessProfile.paymentInfo,
        guaranteeInfo: seller.businessProfile.guaranteeInfo,
        returnPolicy: seller.businessProfile.returnPolicy,
        storeAddress: seller.businessProfile.storeAddress ?? seller.businessProfile.address,
        workingHours: seller.businessProfile.workingHours,
      },
      products: plan.products.map((product) => ({
        name: product.name,
        price: Number(product.price).toLocaleString("en-US"),
        description: product.description,
        benefit: product.benefit ?? undefined,
        sellingPoints: product.sellingPoints,
        color: product.color ?? undefined,
        size: product.size ?? undefined,
        brand: product.brand ?? undefined,
      })),
      lastProduct: plan.lastProduct
        ? {
            name: plan.lastProduct.name,
            price: Number(plan.lastProduct.price).toLocaleString("en-US"),
            description: plan.lastProduct.description,
            benefit: plan.lastProduct.benefit ?? undefined,
            sellingPoints: plan.lastProduct.sellingPoints,
          }
        : null,
      selectedProduct: session.selectedProduct
        ? {
            name: session.selectedProduct.name,
            price: Number(session.selectedProduct.price).toLocaleString("en-US"),
            description: session.selectedProduct.description,
            benefit: session.selectedProduct.benefit ?? undefined,
            sellingPoints: session.selectedProduct.sellingPoints,
          }
        : null,
      userMessage,
      context: plan.localReply,
      orderState: plan.orderState,
      deliveryMethod: session.deliveryMethod,
      addressText: session.addressText,
      locationLat: session.locationLat,
      locationLng: session.locationLng,
      phone: session.phone,
      paymentMethod: session.paymentMethod,
      subtotal: session.subtotal,
      deliveryFee: session.deliveryFee,
      total: session.total,
    });
    return reply || plan.localReply;
  } catch {
    return plan.localReply;
  }
}

function isFollowUpSelection(normalizedMessage: string) {
  return /\b(shuni|shu|that one|this one|uni|его|эту|осыны)\b/i.test(normalizedMessage);
}

function parseListSelection(normalizedMessage: string, products: Product[]) {
  const match = normalizedMessage.match(/^\s*([1-3])\s*$/);
  if (!match) return null;
  const index = Number(match[1]) - 1;
  return products[index] ?? null;
}

function isPositiveSelection(normalizedMessage: string) {
  return /\b(yoqdi|ma'qul|maqbul|olaman|sotib olaman|shu yoqdi|i like it|беру|ұнады)\b/i.test(normalizedMessage);
}

function localizeUnavailableMessage(input: {
  language: SupportedLanguage;
  categoryLabel?: string;
  query: string;
  availableCategoryLabels: string[];
  sameCategoryAlternatives?: Product[];
}) {
  const categories = input.availableCategoryLabels.join(", ");
  const alternatives =
    input.sameCategoryAlternatives && input.sameCategoryAlternatives.length > 0
      ? input.sameCategoryAlternatives
          .map((product) => `${product.name} - ${Number(product.price).toLocaleString("en-US")}`)
          .join("\n")
      : "";

  if (input.language === "ru") {
    return alternatives
      ? `${input.query} сейчас нет. Но в этом разделе есть такие варианты:\n${alternatives}`
      : `${input.query} сейчас нет. Доступные разделы магазина: ${categories}.`;
  }

  if (input.language === "en") {
    return alternatives
      ? `${input.query} is not available right now. The closest options in this category are:\n${alternatives}`
      : `${input.query} is not available right now. Available store sections: ${categories}.`;
  }

  if (input.language === "kk") {
    return alternatives
      ? `${input.query} қазір қолжетімді емес. Бірақ осы бөлімде мына нұсқалар бар:\n${alternatives}`
      : `${input.query} қазір қолжетімді емес. Дүкендегі қолжетімді бөлімдер: ${categories}.`;
  }

  return alternatives
    ? `${input.query} hozircha mavjud emas. Lekin shu bo'limda quyidagi variantlar bor:\n${alternatives}`
    : `${input.query} hozircha mavjud emas. Do'konda mavjud bo'lgan bo'limlar: ${categories}.`;
}

function fallbackWithCatalog(plan: ResponsePlan, categories: string[]) {
  const categoriesLine =
    categories.length > 0
      ? plan.language === "ru"
        ? `Доступные разделы: ${categories.join(", ")}.`
        : plan.language === "en"
          ? `Available sections: ${categories.join(", ")}.`
          : plan.language === "kk"
            ? `Қолжетімді бөлімдер: ${categories.join(", ")}.`
            : `Mavjud bo'limlar: ${categories.join(", ")}.`
      : "";

  const supportLine =
    plan.language === "ru"
      ? "Если нужно, подключу и оператора."
      : plan.language === "en"
        ? "If needed, I can also connect a human operator."
        : plan.language === "kk"
          ? "Қажет болса, операторға да қоса аламын."
          : "Agar xohlasangiz, operatorga ham ulab beraman.";

  return [plan.localReply, categoriesLine, supportLine].filter(Boolean).join("\n");
}

export async function processSalesMessage(input: {
  seller: SellerContext;
  customer: Customer;
  body: InboundBody;
}): Promise<SalesEngineReply> {
  const session = sessionStore.getOrCreate(input.customer.id, input.body.sellerId);
  const normalizedMessage = normalizeText(input.body.message);
  const language = detectLanguage(input.body.message, session.language);
  session.language = language;
  if (input.body.phone) {
    session.phone = input.body.phone;
  }
  if (input.body.location) {
    session.addressText = input.body.location;
  }
  if (input.body.locationLat !== undefined) {
    session.locationLat = input.body.locationLat;
  }
  if (input.body.locationLng !== undefined) {
    session.locationLng = input.body.locationLng;
  }

  const catalog = buildCatalog(input.seller.products, language);
  const availableCategoryLabels = catalogLabels(input.seller.products, language);
  const rawIntent = classifyIntent(input.body.message, session);
  const entities = extractEntities({
    message: input.body.message,
    language,
    sellerProducts: input.seller.products,
  });

  if (entities.budget !== undefined) {
    session.budget = entities.budget;
  }
  session.preferences = [...new Set([...(session.preferences ?? []), ...entities.preferences])];

  const productResult = matchProducts({
    sellerProducts: input.seller.products,
    entities,
    normalizedMessage,
  });

  const listSelection = parseListSelection(normalizedMessage, session.matchedProducts);
  if (listSelection) {
    session.selectedProduct = listSelection;
    session.lastProduct = listSelection;
    session.selectedProducts = [listSelection];
  }

  let intent: EngineIntent = rawIntent;
  const contextualProduct =
    productResult.matchedProducts[0] ??
    listSelection ??
    session.selectedProduct ??
    session.lastProduct;

  if (intent === "PRICE_QUERY" || intent === "PRODUCT_DETAIL") {
    if (!productResult.matchedProducts.length && contextualProduct) {
      session.selectedProducts = contextualProduct ? [contextualProduct] : session.selectedProducts;
    }
  }

  if (intent === "ORDER_INTENT" && !productResult.matchedProducts.length && isFollowUpSelection(normalizedMessage) && contextualProduct) {
    session.selectedProduct = contextualProduct;
    session.selectedProducts = [contextualProduct];
  }

  if (rawIntent === "PRODUCT_SEARCH" && contextualProduct && (listSelection !== null || isPositiveSelection(normalizedMessage))) {
    session.selectedProduct = contextualProduct;
    session.selectedProducts = [contextualProduct];
    intent = "ORDER_INTENT";
  }

  if (
    rawIntent === "ORDER_INTENT" &&
    session.orderState === "IDLE" &&
    !session.selectedProduct &&
    productResult.matchedProductsCount !== 1 &&
    session.selectedProducts.length !== 1
  ) {
    intent = "PRODUCT_SEARCH";
  }

  session.lastIntent = intent;
  session.lastCategory = entities.category;
  session.lastProductQuery = normalizedMessage;

  if (productResult.matchedProducts.length > 0) {
    session.matchedProducts = productResult.matchedProducts;
    session.selectedProducts = productResult.matchedProducts;
    if (productResult.matchedProducts.length === 1) {
      session.selectedProduct = productResult.matchedProducts[0];
      session.lastProduct = productResult.matchedProducts[0];
    }
  } else if (productResult.unavailableCategory) {
    session.matchedProducts = productResult.sameCategoryAlternatives;
    session.selectedProducts = productResult.sameCategoryAlternatives;
    session.selectedProduct = undefined;
    session.lastProduct = undefined;
  } else if (contextualProduct) {
    session.lastProduct = contextualProduct;
  } else {
    session.matchedProducts = [];
  }

  if (productResult.unavailableCategory) {
    session.unavailableProductQuery = input.body.message;
  }

  const debugBase = {
    message: input.body.message,
    normalizedMessage,
    language,
    intent,
    category: productResult.category ?? entities.category,
    lastProduct: session.lastProduct?.name,
    selectedProduct: session.selectedProduct?.name,
    matchedProductsCount: productResult.matchedProductsCount,
    orderState: session.orderState,
    deliveryMethod: session.deliveryMethod,
    hasLocation: Boolean(session.locationLat || session.locationLng || session.addressText),
    hasPhone: Boolean(session.phone),
    paymentMethod: session.paymentMethod,
    sellerId: input.seller.id,
  };

  if (intent === "START") {
    await clearOrderDraft(input.customer.id);
    sessionStore.clear(input.customer.id, input.body.sellerId);
    const freshSession = sessionStore.getOrCreate(input.customer.id, input.body.sellerId);
    freshSession.language = language;
    freshSession.orderState = "IDLE";
    freshSession.selectedProduct = undefined;
    freshSession.selectedProducts = [];
    freshSession.fallbackCount = 0;
    const localReply = `${input.seller.botConfig?.welcomeMessage ?? "Assalomu alaykum! Do'konimizga xush kelibsiz."}\nQaysi mahsulot kerak? Xohlasangiz, katalogni ham ko'rsatib beraman.`;
    const plan = buildPlan({
      routeBranch: "start",
      intent,
      language,
      catalog,
      orderState: freshSession.orderState,
      localReply,
      context: "Customer started a fresh session.",
    });
    console.log({ ...debugBase, routeBranch: plan.routeBranch });
    const reply = await humanizeReply({ plan, userMessage: input.body.message, seller: input.seller, session: freshSession });
    freshSession.lastBotReply = reply;
    sessionStore.save(freshSession);
    return toApiResponse(plan, reply);
  }

  const orderDecision = await handleOrderState({
    session,
    intent,
    message: input.body.message,
    language,
    customer: input.customer,
    sellerId: input.seller.id,
    sellerProfile: input.seller.businessProfile,
    location: input.body.location,
    locationLat: input.body.locationLat,
    locationLng: input.body.locationLng,
  });

  if (orderDecision.handled) {
    const plan = buildPlan({
      routeBranch: orderDecision.routeBranch ?? "order_flow",
      intent: intent === "ORDER_CANCEL" ? "ORDER_CANCEL" : "ORDER_INTENT",
      language,
      category: productResult.category ?? entities.category,
      products: session.selectedProduct ? [session.selectedProduct] : session.selectedProducts,
      lastProduct: session.lastProduct,
      catalog,
      orderState: session.orderState,
      localReply: orderDecision.localReply,
      context: orderDecision.summaryLines?.join("\n") ?? orderDecision.localReply,
    });
    console.log({ ...debugBase, routeBranch: plan.routeBranch });
    const reply = await humanizeReply({ plan, userMessage: input.body.message, seller: input.seller, session });
    console.log({ ...debugBase, routeBranch: plan.routeBranch, usedGemini: reply !== plan.localReply });
    session.lastBotReply = reply;
    sessionStore.save(session);
    return toApiResponse(plan, reply);
  }

  let plan: ResponsePlan;

  switch (intent) {
    case "COMPLAINT":
      if (session.selectedProduct) {
        plan = buildPlan({
          routeBranch: "complaint_recover_product",
          intent: "PRODUCT_DETAIL",
          language,
          category: session.lastCategory,
          products: [session.selectedProduct],
          lastProduct: session.selectedProduct,
          catalog,
          orderState: session.orderState,
          localReply:
            language === "ru"
              ? `Извините, я неправильно понял. Вернемся к ${session.selectedProduct.name}. Если хотите, сразу оформим его.`
              : language === "en"
                ? `You are right, I got it wrong. Let us get back to ${session.selectedProduct.name}. If you want, I can place the order now.`
                : language === "kk"
                  ? `Кешіріңіз, қате түсіндім. ${session.selectedProduct.name} тауарына қайта оралайық. Қаласаңыз, бірден рәсімдеймін.`
                  : `Kechirasiz, noto'g'ri tushunibman. ${session.selectedProduct.name} bo'yicha davom etamiz. Xohlasangiz, hoziroq rasmiylashtiramiz.`,
        });
        break;
      }

      if (session.unavailableProductQuery) {
        plan = buildPlan({
          routeBranch: "complaint_recover_unavailable",
          intent: "PRODUCT_SEARCH",
          language,
          category: session.lastCategory,
          products: session.matchedProducts,
          lastProduct: undefined,
          catalog,
          orderState: session.orderState,
          localReply:
            (language === "ru"
              ? "Извините, я неправильно понял. "
              : language === "en"
                ? "Sorry, I misunderstood. "
                : language === "kk"
                  ? "Кешіріңіз, қате түсіндім. "
                  : "Kechirasiz, noto'g'ri tushunibman. ") +
            localizeUnavailableMessage({
              language,
              categoryLabel: session.lastCategory ? localizeCategoryName(session.lastCategory, language) : undefined,
              query: session.unavailableProductQuery,
              availableCategoryLabels,
              sameCategoryAlternatives: session.matchedProducts,
            }),
        });
        break;
      }

      plan = buildPlan({
        routeBranch: "complaint",
        intent,
        language,
        catalog,
        orderState: session.orderState,
        localReply: buildLocalReply({ intent, language, catalog }),
        lastProduct: session.lastProduct,
      });
      break;
    case "CATALOG_EXPLANATION":
      plan = buildPlan({
        routeBranch: "catalog_explanation",
        intent,
        language,
        catalog,
        orderState: session.orderState,
        localReply: buildLocalReply({ intent, language, catalog }),
        lastProduct: session.lastProduct,
      });
      break;
    case "CATALOG_REQUEST":
      plan = buildPlan({
        routeBranch: "catalog_request",
        intent,
        language,
        catalog,
        orderState: session.orderState,
        localReply: buildLocalReply({ intent, language, catalog }),
        lastProduct: session.lastProduct,
      });
      break;
    case "PAYMENT_QUERY":
      plan = buildPlan({
        routeBranch: "payment",
        intent,
        language,
        catalog,
        orderState: session.orderState,
        localReply: buildLocalReply({ intent, language, lastProduct: session.lastProduct }),
        lastProduct: session.lastProduct,
      });
      break;
    case "DELIVERY_QUERY":
      plan = buildPlan({
        routeBranch: "delivery",
        intent,
        language,
        catalog,
        orderState: session.orderState,
        localReply: `${buildLocalReply({ intent, language })} ${
          input.seller.businessProfile.deliveryInfo ?? ""
        } ${input.seller.businessProfile.workingHours ? `Ish vaqti: ${input.seller.businessProfile.workingHours}.` : ""}`.trim(),
        lastProduct: session.lastProduct,
      });
      break;
    case "PRICE_QUERY":
      plan = buildPlan({
        routeBranch: "price_query",
        intent,
        language,
        category: session.lastCategory,
        products: contextualProduct ? [contextualProduct] : [],
        lastProduct: contextualProduct,
        catalog,
        orderState: session.orderState,
        localReply: buildLocalReply({ intent, language, lastProduct: contextualProduct, products: contextualProduct ? [contextualProduct] : [] }),
      });
      break;
    case "PRODUCT_DETAIL":
      if (!contextualProduct && session.unavailableProductQuery) {
        plan = buildPlan({
          routeBranch: "unavailable_followup",
          intent: "PRODUCT_SEARCH",
          language,
          category: session.lastCategory,
          products: session.matchedProducts,
          lastProduct: undefined,
          catalog,
          orderState: session.orderState,
          localReply: localizeUnavailableMessage({
            language,
            categoryLabel: session.lastCategory ? localizeCategoryName(session.lastCategory, language) : undefined,
            query: session.unavailableProductQuery,
            availableCategoryLabels,
            sameCategoryAlternatives: session.matchedProducts,
          }),
        });
        break;
      }
      plan = buildPlan({
        routeBranch: "product_detail",
        intent,
        language,
        category: session.lastCategory,
        products: contextualProduct ? [contextualProduct] : [],
        lastProduct: contextualProduct,
        catalog,
        orderState: session.orderState,
        localReply: buildLocalReply({ intent, language, lastProduct: contextualProduct, products: contextualProduct ? [contextualProduct] : [] }),
      });
      break;
    case "SMALL_TALK":
      plan = buildPlan({
        routeBranch: "small_talk",
        intent,
        language,
        catalog,
        orderState: session.orderState,
        localReply: buildLocalReply({ intent, language }),
        lastProduct: session.lastProduct,
      });
      break;
    case "HUMAN_SUPPORT":
      plan = buildPlan({
        routeBranch: "human_support",
        intent,
        language,
        catalog,
        orderState: session.orderState,
        localReply: buildLocalReply({ intent, language, catalog }),
        lastProduct: session.lastProduct,
      });
      break;
    case "PRODUCT_COMPARE":
    case "PRODUCT_SEARCH": {
      const unavailable = Boolean(productResult.unavailableCategory) || Boolean(entities.category && productResult.matchedProductsCount === 0);
      const localReply = unavailable
        ? localizeUnavailableMessage({
            language,
            categoryLabel: productResult.category ? localizeCategoryName(productResult.category, language) : undefined,
            query: input.body.message,
            availableCategoryLabels,
            sameCategoryAlternatives: productResult.sameCategoryAlternatives,
          })
        : buildLocalReply({
            intent,
            language,
            categoryLabel: productResult.category ? localizeCategoryName(productResult.category, language) : undefined,
            products: productResult.matchedProducts,
            catalog,
            unavailable,
          });
      plan = buildPlan({
        routeBranch: unavailable ? "unavailable_category" : "product_match",
        intent,
        language,
        category: productResult.category,
        products: unavailable ? productResult.sameCategoryAlternatives : productResult.matchedProducts,
        lastProduct: session.lastProduct,
        catalog,
        orderState: session.orderState,
        localReply,
      });
      break;
    }
    case "UNKNOWN":
    default:
      plan = buildPlan({
        routeBranch: "fallback",
        intent: "UNKNOWN",
        language,
        catalog,
        orderState: session.orderState,
        localReply: buildLocalReply({ intent: "UNKNOWN", language, catalog, lastProduct: session.lastProduct }),
        lastProduct: session.lastProduct,
      });
      break;
  }

  console.log({
    ...debugBase,
    routeBranch: plan.routeBranch,
  });

  let reply = await humanizeReply({ plan, userMessage: input.body.message, seller: input.seller, session });
  console.log({ ...debugBase, routeBranch: plan.routeBranch, usedGemini: reply !== plan.localReply });

  if (plan.routeBranch === "fallback") {
    session.fallbackCount += 1;
    if (session.lastBotReply === reply || session.fallbackCount >= 2) {
      reply = fallbackWithCatalog(plan, availableCategoryLabels);
      plan = {
        ...plan,
        routeBranch: "fallback_catalog",
        localReply: reply,
        context: reply,
      };
    }
  } else {
    session.fallbackCount = 0;
  }

  session.lastBotReply = reply;
  sessionStore.save(session);
  return toApiResponse(plan, reply);
}
