import type { SalesIntent } from "./types";

const SMALL_TALK_PATTERN = /\b(qaley|qalaysiz|aloo|alooo|alo|nima gap|salom|assalom|assalomu alaykum|hello|hi)\b/i;
const ORDER_PATTERN = /\b(olmoqchiman|zakaz|buyurtma|bering|olaman|order)\b/i;
const PAYMENT_PATTERN = /\b(pul o['`]?tdimi|to['`]?ladim|toladim|payment|paid)\b/i;
const DELIVERY_PATTERN = /\b(qachon yetadi|yetkazib|delivery|dostavka)\b/i;
const CATALOG_PATTERN = /\b(qanaqa mahsulotlar bor|nimalar bor|katalog|catalog|turlar|bo['`‘’]limlar|nima sotasiz)\b/i;
const UNAVAILABLE_PATTERN = /\b(moshina|mashina|uy|zapchast|mebel)\b/i;
const PRODUCT_PATTERN = /\b(oyoq kiyim|krossovka|telefon|charger|kepka|bosh kiyim|mahsulot|kiyim|uy jihoz|aksessuar)\b/i;

export function classifyIntent(message: string): { intent: SalesIntent; confidence: number } {
  const normalized = message.trim().toLowerCase();

  if (SMALL_TALK_PATTERN.test(normalized)) {
    return { intent: "SMALL_TALK", confidence: 0.98 };
  }

  if (PAYMENT_PATTERN.test(normalized)) {
    return { intent: "PAYMENT_QUERY", confidence: 0.96 };
  }

  if (ORDER_PATTERN.test(normalized)) {
    return { intent: "ORDER_INTENT", confidence: 0.94 };
  }

  if (DELIVERY_PATTERN.test(normalized)) {
    return { intent: "DELIVERY_QUERY", confidence: 0.9 };
  }

  if (UNAVAILABLE_PATTERN.test(normalized)) {
    return { intent: "UNAVAILABLE_CATEGORY", confidence: 0.95 };
  }

  if (CATALOG_PATTERN.test(normalized) || PRODUCT_PATTERN.test(normalized)) {
    return { intent: CATALOG_PATTERN.test(normalized) ? "CATALOG" : "PRODUCT_SEARCH", confidence: 0.92 };
  }

  return { intent: "UNKNOWN", confidence: 0.2 };
}
