import type { SalesSession } from "./sessionStore";
import { normalizeText } from "./languageDetector";

export type EngineIntent =
  | "START"
  | "SMALL_TALK"
  | "CATALOG_REQUEST"
  | "CATALOG_EXPLANATION"
  | "PRODUCT_SEARCH"
  | "PRODUCT_COMPARE"
  | "PRODUCT_DETAIL"
  | "PRICE_QUERY"
  | "DELIVERY_QUERY"
  | "PAYMENT_QUERY"
  | "ORDER_INTENT"
  | "ORDER_CONFIRM"
  | "ORDER_CANCEL"
  | "COMPLAINT"
  | "UNAVAILABLE_PRODUCT"
  | "HUMAN_SUPPORT"
  | "UNKNOWN";

const ORDER_CANCEL_PATTERNS = [
  "cancel",
  "bekor",
  "otmena",
  "отмена",
  "отменить",
  "cancel order",
];

const HUMAN_SUPPORT_PATTERNS = [
  "operator",
  "оператор",
  "support",
  "manager",
  "менеджер",
  "admin",
  "админ",
  "odam bilan",
  "human support",
];

const COMPLAINT_PATTERNS = [
  "qaytar",
  "takror",
  "robot",
  "repeat",
  "repeating",
  "complaint",
  "again and again",
  "жалу",
  "жалоба",
  "қайтал",
  "aniq aytdim",
  "tushunmading",
  "noto'g'ri",
  "notogri",
  "garang",
  "tushunmebsan",
  "tushunmabsan",
  "nimaaaa",
  "javob ber",
  "ne ponyal",
  "не понял",
  "wrong",
  "сен түсінбедің",
];

const ORDER_CONFIRM_PATTERNS = [
  "ha",
  "hop",
  "xa",
  "yes",
  "confirm",
  "tasdiq",
  "да",
  "подтверждаю",
  "иә",
];

const SMALL_TALK_PATTERNS = [
  "qaley",
  "qalaysiz",
  "nima gap",
  "salom",
  "assalomu alaykum",
  "assalom",
  "aloo",
  "alo",
  "hello",
  "hi",
  "hey",
  "привет",
  "здравствуйте",
  "добрый день",
  "сәлем",
  "салем",
  "қалайсың",
  "қалайсыз",
];

const CATALOG_EXPLANATION_PATTERNS = [
  "katalog nima",
  "catalog nima",
  "what is catalog",
  "what is a catalog",
  "что такое каталог",
  "каталог деген не",
];

const CATALOG_REQUEST_PATTERNS = [
  "qanaqa mahsulotlar bor",
  "qanday mahsulotlar bor",
  "nimalar bor",
  "nima bor o'zi",
  "nima bor ozi",
  "qanday mahsulotlar mavjud",
  "katalog",
  "catalog",
  "bo'limlar",
  "bolimlar",
  "turlar",
  "nima sotasiz",
  "what products do you have",
  "what do you have",
  "show catalog",
  "какие товары есть",
  "ассортимент",
  "какие товары у вас есть",
  "что есть",
  "покажи каталог",
  "какие разделы есть",
  "қандай тауарлар бар",
  "қандай тауар бар",
  "каталогты көрсет",
  "бөлімдер",
];

const PRODUCT_DETAIL_PATTERNS = [
  "bu qanday mahsulot",
  "nima qiladi",
  "haqida gapirib ber",
  "haqida ayt",
  "topildimi",
  "расскажи",
  "расскажи про",
  "tell me about it",
  "tell me about",
  "what is this product",
  "what does it do",
  "осы туралы айт",
  "айтып бер",
];

const PAYMENT_PATTERNS = [
  "pul o'tdimi",
  "pul o'td",
  "pul otdimi",
  "to'lov o'tdimi",
  "оплата прошла",
  "платеж прошел",
  "payment done",
  "did payment go through",
  "payment received",
  "төлем өтті ме",
];

const DELIVERY_PATTERNS = [
  "yetkazib",
  "yetkazish",
  "dostavka",
  "доставка",
  "доставить",
  "delivery",
  "shipping",
  "жеткізу",
  "жеткiзу",
  "жеткізесіз",
];

const COMPARE_PATTERNS = [
  "qaysi biri",
  "solishtir",
  "taqqosla",
  "taqqoslang",
  "compare",
  "comparison",
  "vs",
  "какой лучше",
  "сравни",
  "сравнить",
  "қайсысы жақсы",
];

const PRICE_PATTERNS = [
  "qancha",
  "narx",
  "price",
  "cost",
  "how much",
  "цена",
  "сколько стоит",
  "бағасы",
  "қанша",
];

const ORDER_PATTERNS = [
  "olaman",
  "olmoqchiman",
  "sotib olaman",
  "shuni olaman",
  "buyurtma",
  "zakaz",
  "заказ",
  "хочу купить",
  "куплю",
  "i want to buy",
  "i'll take it",
  "place order",
  "сатып алғым келеді",
  "аламын",
];

function containsPattern(normalized: string, patterns: string[]) {
  return patterns.some((pattern) => {
    if (normalized === pattern) return true;
    return normalized.startsWith(`${pattern} `) || normalized.endsWith(` ${pattern}`) || normalized.includes(` ${pattern} `);
  });
}

export function classifyIntent(message: string, session: SalesSession): EngineIntent {
  const normalized = normalizeText(message);

  if (normalized === "/start") return "START";

  if (containsPattern(normalized, ORDER_CANCEL_PATTERNS)) return "ORDER_CANCEL";
  if (containsPattern(normalized, HUMAN_SUPPORT_PATTERNS)) return "HUMAN_SUPPORT";
  if (containsPattern(normalized, COMPLAINT_PATTERNS)) return "COMPLAINT";

  if (session.orderState !== "IDLE" && containsPattern(normalized, ORDER_CONFIRM_PATTERNS)) {
    return "ORDER_CONFIRM";
  }

  if (containsPattern(normalized, CATALOG_EXPLANATION_PATTERNS)) return "CATALOG_EXPLANATION";
  if (containsPattern(normalized, CATALOG_REQUEST_PATTERNS)) return "CATALOG_REQUEST";
  if (containsPattern(normalized, PAYMENT_PATTERNS)) return "PAYMENT_QUERY";
  if (containsPattern(normalized, DELIVERY_PATTERNS)) return "DELIVERY_QUERY";
  if (containsPattern(normalized, PRODUCT_DETAIL_PATTERNS)) return "PRODUCT_DETAIL";
  if (containsPattern(normalized, SMALL_TALK_PATTERNS)) return "SMALL_TALK";
  if (containsPattern(normalized, COMPARE_PATTERNS)) return "PRODUCT_COMPARE";
  if (containsPattern(normalized, PRICE_PATTERNS)) return "PRICE_QUERY";
  if (containsPattern(normalized, ORDER_PATTERNS)) return "ORDER_INTENT";

  if (normalized.length > 0) {
    return "PRODUCT_SEARCH";
  }

  return "UNKNOWN";
}
