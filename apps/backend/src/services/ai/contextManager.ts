import { detectCategory } from "./categoryDetector";
import type { Language, Session } from "./types";

const STOP_WORDS = new Set([
  "salom",
  "hello",
  "telefon",
  "charger",
  "oyoq",
  "kiyim",
  "krossovka",
  "kepka",
  "bosh",
  "kiyimlar",
  "olmoqchiman",
  "zakaz",
  "bering",
  "qachon",
  "yetadi",
  "kerak",
  "bormi",
  "narx",
  "qancha",
]);

export function detectLanguage(message: string): Language {
  if (/[А-Яа-яЁё]/.test(message)) {
    return "ru";
  }

  const normalized = message.toLowerCase();

  if (/\b(hello|hi|please|delivery|payment|order status|i want|can you)\b/i.test(normalized)) {
    return "en";
  }

  return "uz";
}

function extractBudget(message: string) {
  const matches = [...message.matchAll(/\b(\d{4,9})\b/g)];

  for (const match of matches) {
    const value = Number(match[1]);

    if (Number.isFinite(value) && value >= 1000 && value <= 9_999_999) {
      return value;
    }
  }

  return undefined;
}

function extractPreferences(message: string) {
  const words = (message.toLowerCase().match(/[a-zA-Z\u0400-\u04FF']+/g) ?? [])
    .map((word) => word.trim())
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));

  return [...new Set(words)];
}

export function resetSessionOrderState(session: Session) {
  session.selectedProduct = undefined;
  session.deliveryType = undefined;
  session.deliveryAddress = undefined;
  session.phone = undefined;
  session.state = "BROWSING";
}

export function updateSession(session: Session, message: string) {
  const nextCategory = detectCategory(message);
  const previousCategory = session.lastCategory;

  if (nextCategory) {
    session.lastCategory = nextCategory;
  }

  if (nextCategory && previousCategory && previousCategory !== nextCategory) {
    session.selectedProducts = [];
    resetSessionOrderState(session);
  }

  const budget = extractBudget(message);
  if (budget !== undefined) {
    session.budget = budget;
  }

  const preferences = extractPreferences(message);
  if (preferences.length > 0) {
    session.preferences = [...new Set([...(session.preferences ?? []), ...preferences])];
  }

  session.updatedAt = Date.now();
  return session;
}
