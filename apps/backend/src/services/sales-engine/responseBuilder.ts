import type { Product } from "@prisma/client";
import type { AiSalesResponse } from "@sellora/shared";
import type { CatalogCategory } from "./catalogService";
import type { SupportedLanguage } from "./languageDetector";
import type { EngineIntent } from "./intentClassifier";
import type { OrderState } from "./sessionStore";

export type ResponsePlan = {
  routeBranch: string;
  intent: EngineIntent;
  language: SupportedLanguage;
  category?: string;
  products: Product[];
  lastProduct?: Product;
  catalog: CatalogCategory[];
  localReply: string;
  context: string;
  orderState: OrderState;
  customerIntent: AiSalesResponse["customer_intent"];
  nextAction: AiSalesResponse["next_action"];
  leadStatus: AiSalesResponse["lead_status"];
  leadScore: number;
};

function productList(products: Product[]) {
  return products
    .map((product, index) => `${index + 1}. ${product.name} - ${Number(product.price).toLocaleString("en-US")}\n${product.benefit ?? product.description}`)
    .join("\n");
}

export function buildPlan(input: {
  routeBranch: string;
  intent: EngineIntent;
  language: SupportedLanguage;
  category?: string;
  products?: Product[];
  lastProduct?: Product;
  catalog?: CatalogCategory[];
  orderState: OrderState;
  localReply?: string;
  context?: string;
}): ResponsePlan {
  const products = input.products ?? [];
  const catalog = input.catalog ?? [];
  const localReply =
    input.localReply ??
    (input.language === "en"
      ? "I am here to help. Tell me what kind of product you need."
      : "Sizga yordam beraman. Qanday mahsulot kerakligini yozing.");

  return {
    routeBranch: input.routeBranch,
    intent: input.intent,
    language: input.language,
    category: input.category,
    products,
    lastProduct: input.lastProduct,
    catalog,
    localReply,
    context: input.context ?? localReply,
    orderState: input.orderState,
    customerIntent:
      input.intent === "ORDER_INTENT" || input.orderState !== "IDLE"
        ? "order"
        : input.intent === "DELIVERY_QUERY"
          ? "delivery"
          : input.intent === "SMALL_TALK" || input.intent === "START"
            ? "greeting"
            : input.intent === "COMPLAINT"
              ? "complaint"
              : input.intent === "UNKNOWN"
                ? "unknown"
                : "product_search",
    nextAction:
      input.intent === "ORDER_INTENT" || input.orderState !== "IDLE"
        ? "collect_contact"
        : input.intent === "PRODUCT_SEARCH" || input.intent === "PRODUCT_COMPARE" || input.intent === "PRICE_QUERY"
          ? "recommend_product"
          : "ask_question",
    leadStatus: input.intent === "ORDER_INTENT" || input.orderState === "WAITING_CONFIRMATION" ? "hot" : "warm",
    leadScore:
      input.intent === "START"
        ? 10
        : input.intent === "SMALL_TALK"
          ? 12
          : input.intent === "UNKNOWN"
            ? 20
            : input.intent === "ORDER_INTENT"
              ? 90
              : 55,
  };
}

export function buildLocalReply(input: {
  intent: EngineIntent;
  language: SupportedLanguage;
  categoryLabel?: string;
  products?: Product[];
  lastProduct?: Product;
  catalog?: CatalogCategory[];
  unavailable?: boolean;
  orderState?: OrderState;
  summaryLines?: string[];
}) {
  const products = input.products ?? [];
  const catalog = input.catalog ?? [];
  const lastProduct = input.lastProduct;
  const summary = input.summaryLines?.join("\n");
  const catalogLabels = catalog.map((item) => item.label).join(", ");
  const t =
    input.language === "ru"
      ? {
          start: "Здравствуйте! Добро пожаловать в магазин.\nКакой товар нужен? Если хотите, могу сразу показать каталог.",
          smallTalk: "Хорошо, спасибо. Какой товар вам нужен?",
          catalogExp: `Каталог - это список товаров магазина. Сейчас покажу доступные разделы:\n${catalogLabels}`,
          catalogAsk: `Сейчас у нас есть такие разделы:\n${catalog.map((item) => `• ${item.label}${item.examples[0] ? ` - ${item.examples[0]}` : ""}`).join("\n")}\nКакой раздел посмотрим?`,
          payment: "Сейчас проверю. Если чек есть, отправьте его, оператор подтвердит.",
          delivery: "По доставке и самовывозу всё подскажу. Какой товар вас интересует?",
          unavailable: `Сейчас по этому направлению товаров нет. Но у нас есть такие разделы: ${catalogLabels}. Что показать?`,
          choose: `Есть подходящие варианты:\n${productList(products)}\nКакой из них вам ближе?`,
          detail: lastProduct ? `${lastProduct.name}:\n${lastProduct.benefit ?? lastProduct.description}` : `Уточните, о каком товаре идет речь.`,
          price: lastProduct ? `${lastProduct.name} стоит ${Number(lastProduct.price).toLocaleString("en-US")}.` : "Уточните, для какого товара нужна цена.",
          summary: summary ?? "Подготовил краткое подтверждение заказа. Проверьте, всё ли верно.",
          complaint: `Понимаю. Давайте без повторов: вот доступные разделы - ${catalogLabels}. Что показать?`,
          support: "Хорошо, при необходимости подключим оператора. Скажите, по какому товару вопрос.",
          fallback: `Покажу доступные разделы: ${catalogLabels}. Какой вариант вас интересует?`,
        }
      : input.language === "en"
        ? {
            start: "Hello! Welcome to the store.\nWhat product do you need? If you want, I can show the catalog right away.",
            smallTalk: "I am good, thank you. What product are you looking for?",
            catalogExp: `A catalog is the list of products in the store. Here are the available sections:\n${catalogLabels}`,
            catalogAsk: `We currently have these sections:\n${catalog.map((item) => `• ${item.label}${item.examples[0] ? ` - ${item.examples[0]}` : ""}`).join("\n")}\nWhich one shall we look at?`,
            payment: "I will check now. If you have the receipt, send it and the operator will confirm it.",
            delivery: "I can explain delivery and pickup. Which product are you asking about?",
            unavailable: `There are no products in that direction right now. But we have these sections: ${catalogLabels}. Which one should I show?`,
            choose: `I found suitable options:\n${productList(products)}\nWhich one do you like?`,
            detail: lastProduct ? `${lastProduct.name}:\n${lastProduct.benefit ?? lastProduct.description}` : "Tell me which product you mean.",
            price: lastProduct ? `${lastProduct.name} costs ${Number(lastProduct.price).toLocaleString("en-US")}.` : "Tell me which product price you need.",
            summary: summary ?? "I prepared the order summary. Please confirm if everything is correct.",
            complaint: `Fair point. Let us skip repetition and look at the available sections: ${catalogLabels}.`,
            support: "Sure. If needed, I can hand this over to a human operator. First tell me which product this is about.",
            fallback: `Let me show the available sections: ${catalogLabels}. Which one interests you?`,
          }
        : input.language === "kk"
          ? {
              start: "Сәлеметсіз бе! Дүкенге қош келдіңіз.\nҚандай тауар керек? Қаласаңыз, каталогты бірден көрсетемін.",
              smallTalk: "Жақсы, рақмет. Сізге қандай тауар керек еді?",
              catalogExp: `Каталог - дүкендегі тауарлар тізімі. Қазір қолжетімді бөлімдерді көрсетемін:\n${catalogLabels}`,
              catalogAsk: `Қазір бізде мынадай бөлімдер бар:\n${catalog.map((item) => `• ${item.label}${item.examples[0] ? ` - ${item.examples[0]}` : ""}`).join("\n")}\nҚайсысын қараймыз?`,
              payment: "Қазір тексеріп көремін. Егер чек болса, жіберіңіз, оператор растайды.",
              delivery: "Жеткізу мен алып кету туралы айтып беремін. Қай тауар бойынша қарап берейін?",
              unavailable: `Әзірге бұл бағытта тауар жоқ. Бірақ бізде мына бөлімдер бар: ${catalogLabels}. Қайсысын көрсетейін?`,
              choose: `Сізге сай нұсқалар бар:\n${productList(products)}\nҚайсысы ұнады?`,
              detail: lastProduct ? `${lastProduct.name}:\n${lastProduct.benefit ?? lastProduct.description}` : "Қай тауар туралы айтып тұрғаныңызды нақтылаңыз.",
              price: lastProduct ? `${lastProduct.name} бағасы ${Number(lastProduct.price).toLocaleString("en-US")}.` : "Қай тауардың бағасын сұрап тұрғаныңызды жазыңыз.",
              summary: summary ?? "Тапсырыс қорытындысын дайындадым. Дұрыс болса, растаңыз.",
              complaint: `Түсіндім. Қайталамай, қолжетімді бөлімдерді көрсетемін: ${catalogLabels}.`,
              support: "Жарайды, қажет болса операторға қосамын. Әуелі қай тауар бойынша екенін айтыңыз.",
              fallback: `Қолжетімді бөлімдерді көрсетемін: ${catalogLabels}. Қайсысы қызық?`,
            }
          : {
              start: "Assalomu alaykum! Do'konimizga xush kelibsiz.\nQanday mahsulot kerak? Xohlasangiz, katalogni birdan ko'rsataman.",
              smallTalk: "Yaxshi, rahmat. Sizga qanday mahsulot kerak edi?",
              catalogExp: `Katalog - bu do'kondagi mahsulotlar ro'yxati. Hozir mavjud bo'limlarni ko'rsataman:\n${catalogLabels}`,
              catalogAsk: `Bizda hozir quyidagi bo'limlar bor:\n${catalog.map((item) => `• ${item.label}${item.examples[0] ? ` - ${item.examples[0]}` : ""}`).join("\n")}\nQaysi birini ko'raylik?`,
              payment: "Hozir tekshirib ko'raman. Agar chek bo'lsa, yuboring, operator tasdiqlab beradi.",
              delivery: "Yetkazib berish va olib ketish bo'yicha aytib beraman. Qaysi mahsulot bo'yicha ko'raylik?",
              unavailable: `Hozircha bu yo'nalish bo'yicha mahsulot topilmadi. Lekin bizda quyidagi bo'limlar bor: ${catalogLabels}. Qaysi birini ko'raylik?`,
              choose: `Siz aytgan narsaga mos variantlar bor:\n${productList(products)}\nQaysi biri sizga yoqdi?`,
              detail: lastProduct ? `${lastProduct.name} haqida qisqacha:\n${lastProduct.benefit ?? lastProduct.description}` : "Qaysi mahsulot haqida so'rayotganingizni yozing.",
              price: lastProduct ? `${lastProduct.name} narxi ${Number(lastProduct.price).toLocaleString("en-US")} so'm.` : "Qaysi mahsulot narxini so'rayotganingizni yozing.",
              summary: summary ?? "Buyurtma qisqacha tayyor. Hammasi to'g'ri bo'lsa, tasdiqlang.",
              complaint: `Tushundim. Bir xil gapni takrorlamay, mavjud bo'limlarni ko'rsataman: ${catalogLabels}.`,
              support: "Mayli, kerak bo'lsa operatorga ulab beraman. Avval qaysi mahsulot bo'yicha yozayotganingizni ayting.",
              fallback: `Katalogni ko'rsataman: ${catalogLabels}. Qaysi yo'nalishni ko'rib beray?`,
            };

  switch (input.intent) {
    case "START":
      return t.start;
    case "SMALL_TALK":
      return t.smallTalk;
    case "CATALOG_EXPLANATION":
      return t.catalogExp;
    case "CATALOG_REQUEST":
      return t.catalogAsk;
    case "PAYMENT_QUERY":
      return t.payment;
    case "DELIVERY_QUERY":
      return t.delivery;
    case "PRODUCT_DETAIL":
      return t.detail;
    case "PRODUCT_COMPARE":
    case "PRICE_QUERY":
      if (input.intent === "PRICE_QUERY" && lastProduct) {
        return t.price;
      }
      if (summary) {
        return t.summary;
      }
    case "PRODUCT_SEARCH":
      if (input.unavailable) {
        return t.unavailable;
      }
      if (products.length > 0) {
        return t.choose;
      }
      return t.fallback;
    case "ORDER_CANCEL":
      return input.language === "en" ? "Okay, I cancelled the current order. If you want, we can look at another product." : "Mayli, joriy buyurtmani bekor qildim. Xohlasangiz, boshqa mahsulotni birga ko'rib chiqamiz.";
    case "COMPLAINT":
      return t.complaint;
    case "HUMAN_SUPPORT":
      return t.support;
    case "UNKNOWN":
    default:
      return t.fallback;
  }
}
