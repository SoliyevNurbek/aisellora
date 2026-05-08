export type SupportedLanguage = "uz" | "ru" | "en" | "kk";

const KAZAKH_LETTERS = /[әіңғқөұүһ]/i;
const CYRILLIC_PATTERN = /[а-яё]/i;
const ENGLISH_HINTS = /\b(hello|what|products|catalog|phone|clothing|delivery|payment|buy|support|compare)\b/i;
const KAZAKH_HINTS = /\b(сәлем|қандай|тауар|бар|киім|жеткізу|сатып|каталог|деген)\b/i;
const RUSSIAN_HINTS = /\b(привет|какие|товары|есть|одежда|доставка|оплата|хочу|купить|каталог)\b/i;

export function normalizeText(message: string) {
  return message
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectLanguage(message: string, fallback: SupportedLanguage = "uz"): SupportedLanguage {
  const normalized = normalizeText(message);

  if (KAZAKH_LETTERS.test(normalized) || KAZAKH_HINTS.test(normalized)) {
    return "kk";
  }

  if (CYRILLIC_PATTERN.test(normalized) || RUSSIAN_HINTS.test(normalized)) {
    return "ru";
  }

  if (ENGLISH_HINTS.test(normalized)) {
    return "en";
  }

  if (/[a-z]/i.test(normalized)) {
    return fallback;
  }

  return fallback;
}
