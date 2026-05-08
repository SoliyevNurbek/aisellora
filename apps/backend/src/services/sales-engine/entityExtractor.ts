import type { Product } from "@prisma/client";
import { normalizeText, type SupportedLanguage } from "./languageDetector";

export type TaxonomyCategory = {
  key: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  nameKk: string;
  synonymsUz: string[];
  synonymsRu: string[];
  synonymsEn: string[];
  synonymsKk: string[];
};

export const CATEGORY_TAXONOMY: TaxonomyCategory[] = [
  {
    key: "clothing",
    nameUz: "Kiyimlar",
    nameRu: "Одежда",
    nameEn: "Clothing",
    nameKk: "Киім",
    synonymsUz: ["kiyim", "kiyimlar", "kostyum", "kostum", "shim", "ko'ylak", "koylak", "kuylak", "futbolka", "fudbolka", "shortik", "hudie", "kepka", "oyoq kiyim", "krossovka", "tufli"],
    synonymsRu: ["одежда", "костюм", "брюки", "рубашка", "футболка", "шорты", "кепка"],
    synonymsEn: ["clothing", "clothes", "suit", "pants", "shirt", "t-shirt", "shorts", "cap", "hoodie", "shoes", "sneakers"],
    synonymsKk: ["киім", "костюм", "шалбар", "жейде", "футболка", "кепка"],
  },
  {
    key: "electronics",
    nameUz: "Elektronika",
    nameRu: "Электроника",
    nameEn: "Electronics",
    nameKk: "Электроника",
    synonymsUz: ["telefon", "smartfon", "iphone", "zaryad", "charger", "quvvatlagich", "planshet", "noutbuk", "quloqchin", "televizor", "tv", "kompyuter"],
    synonymsRu: ["телефон", "смартфон", "айфон", "зарядка", "ноутбук", "планшет", "наушники", "телевизор", "компьютер"],
    synonymsEn: ["phone", "smartphone", "iphone", "charger", "laptop", "tablet", "earbuds", "tv", "television", "computer"],
    synonymsKk: ["телефон", "смартфон", "айфон", "қуаттағыш", "ноутбук", "планшет", "құлаққап", "теледидар", "компьютер"],
  },
  {
    key: "accessories",
    nameUz: "Aksessuarlar",
    nameRu: "Аксессуары",
    nameEn: "Accessories",
    nameKk: "Аксессуарлар",
    synonymsUz: ["aksessuar", "g'ilof", "case", "adapter", "power bank", "kabel", "sumka"],
    synonymsRu: ["аксессуары", "чехол", "кейс", "адаптер", "пауэрбанк", "кабель"],
    synonymsEn: ["accessories", "case", "adapter", "power bank", "cable", "bag"],
    synonymsKk: ["аксессуар", "қап", "адаптер", "пауэрбанк", "кабель", "сөмке"],
  },
  {
    key: "home",
    nameUz: "Uy jihozlari",
    nameRu: "Товары для дома",
    nameEn: "Home goods",
    nameKk: "Үй тауарлары",
    synonymsUz: ["uy", "uy jihoz", "uy jihozlari", "mebel", "divan", "oq divan", "stol", "stul", "storage box", "quti", "tova", "qozon", "idish", "yostiq", "dazmol"],
    synonymsRu: ["дом", "для дома", "мебель", "диван", "стол", "стул", "коробка", "посуда", "сковорода", "подушка", "утюг"],
    synonymsEn: ["home", "home goods", "furniture", "sofa", "chair", "table", "storage box", "pan", "pot", "pillow", "iron"],
    synonymsKk: ["үй", "үйге", "үй тауарлары", "жиһаз", "жиһаздар", "диван", "үстел", "орындық", "қазан", "ыдыс", "жастық"],
  },
  {
    key: "auto",
    nameUz: "Avto",
    nameRu: "Автотовары",
    nameEn: "Auto",
    nameKk: "Авто",
    synonymsUz: ["moshina", "mashina", "avto", "zapchast", "ehtiyot qism"],
    synonymsRu: ["машина", "авто", "запчасти", "автозапчасти"],
    synonymsEn: ["car", "auto", "car parts", "spare parts"],
    synonymsKk: ["көлік", "автокөлік", "авто", "запчасть", "қосалқы бөлшек", "бөлшектер"],
  },
  {
    key: "food",
    nameUz: "Oziq-ovqat",
    nameRu: "Продукты",
    nameEn: "Food",
    nameKk: "Азық-түлік",
    synonymsUz: ["oziq ovqat", "oziq-ovqat", "yegulik", "ichimlik"],
    synonymsRu: ["еда", "продукты", "напитки"],
    synonymsEn: ["food", "groceries", "drinks"],
    synonymsKk: ["азық-түлік", "тамақ"],
  },
  {
    key: "sports",
    nameUz: "Sport",
    nameRu: "Спорт",
    nameEn: "Sports",
    nameKk: "Спорт",
    synonymsUz: ["futbol", "to'p", "top", "futbol to'pi", "sport anjomlari"],
    synonymsRu: ["футбол", "мяч", "спортивные товары"],
    synonymsEn: ["football", "ball", "soccer ball", "sports"],
    synonymsKk: ["футбол", "доп", "спорт тауарлары"],
  },
];

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "assalom",
  "bar",
  "bor",
  "bu",
  "buy",
  "catalog",
  "do",
  "edi",
  "for",
  "have",
  "hello",
  "hi",
  "i",
  "is",
  "kerak",
  "katalog",
  "mahsulot",
  "mahsulotlar",
  "me",
  "mne",
  "moi",
  "my",
  "need",
  "nima",
  "olaman",
  "olmoqchiman",
  "phone",
  "please",
  "products",
  "qalay",
  "qalaysiz",
  "qanaqa",
  "qanday",
  "rahmat",
  "salom",
  "show",
  "siz",
  "telefon",
  "товар",
  "товары",
  "у",
  "вас",
  "есть",
  "мне",
  "нужен",
  "нужна",
  "нужно",
  "привет",
  "сәлем",
  "тауар",
  "қандай",
  "бар",
]);

export type ExtractedEntities = {
  budget?: number;
  preferences: string[];
  category?: string;
  exactProduct?: Product;
  productTerms: string[];
  focusTerms: string[];
};

function levenshtein(left: string, right: string) {
  const dp = Array.from({ length: left.length + 1 }, () => new Array<number>(right.length + 1).fill(0));
  for (let i = 0; i <= left.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= right.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= left.length; i += 1) {
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[left.length][right.length];
}

export function similarity(left: string, right: string) {
  if (!left || !right) return 0;
  const distance = levenshtein(left, right);
  return 1 - distance / Math.max(left.length, right.length, 1);
}

export function tokenizeNormalizedText(text: string) {
  return [...new Set(text.match(/[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*/gu) ?? [])];
}

function allSynonyms(category: TaxonomyCategory) {
  return [
    category.nameUz,
    category.nameRu,
    category.nameEn,
    category.nameKk,
    ...category.synonymsUz,
    ...category.synonymsRu,
    ...category.synonymsEn,
    ...category.synonymsKk,
  ].map(normalizeText);
}

function categorySynonymSet(categoryKey?: string) {
  const category = CATEGORY_TAXONOMY.find((item) => item.key === categoryKey);
  return new Set(category ? allSynonyms(category) : []);
}

function extractBudget(message: string) {
  const compact = message.match(/\b(\d+)\s*k\b/i);
  if (compact) {
    return Number(compact[1]) * 1000;
  }

  const digits = [...message.matchAll(/\b(\d{4,9})\b/g)];
  for (const match of digits) {
    const value = Number(match[1]);
    if (Number.isFinite(value)) {
      return value;
    }
  }
  return undefined;
}

function extractPreferences(normalizedMessage: string, category?: string) {
  const categoryTerms = categorySynonymSet(category);
  return tokenizeNormalizedText(normalizedMessage).filter(
    (token) => token.length > 2 && !STOP_WORDS.has(token) && !categoryTerms.has(token),
  );
}

export function localizeCategoryName(categoryKey: string, language: SupportedLanguage) {
  const category = CATEGORY_TAXONOMY.find((item) => item.key === categoryKey);
  if (!category) return categoryKey;
  if (language === "ru") return category.nameRu;
  if (language === "en") return category.nameEn;
  if (language === "kk") return category.nameKk;
  return category.nameUz;
}

export function mapTextToCategory(normalizedMessage: string, sellerProducts: Product[]) {
  const sellerCategoryTexts = [...new Set(sellerProducts.map((product) => normalizeText(product.category)))];
  const tokens = tokenizeNormalizedText(normalizedMessage);
  let bestMatch: { key: string; score: number } | null = null;

  for (const category of CATEGORY_TAXONOMY) {
    const synonyms = allSynonyms(category);
    for (const synonym of synonyms) {
      if (normalizedMessage.includes(synonym)) {
        const score = synonym.length + 5;
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = { key: category.key, score };
        }
      }

      for (const token of tokens) {
        const score = similarity(token, synonym);
        if (score >= 0.84 && (!bestMatch || score * 10 > bestMatch.score)) {
          bestMatch = { key: category.key, score: score * 10 };
        }
      }
    }

    for (const sellerCategory of sellerCategoryTexts) {
      const score = Math.max(...synonyms.map((synonym) => similarity(sellerCategory, synonym)));
      if (score >= 0.72 && normalizedMessage.includes(sellerCategory) && (!bestMatch || score * 10 > bestMatch.score)) {
        bestMatch = { key: category.key, score: score * 10 };
      }
    }
  }

  return bestMatch?.key;
}

function findExactProduct(normalizedMessage: string, sellerProducts: Product[]) {
  return (
    sellerProducts.find((product) => normalizedMessage.includes(normalizeText(product.name))) ??
    sellerProducts.find((product) => similarity(normalizedMessage, normalizeText(product.name)) >= 0.9)
  );
}

export function extractEntities(input: {
  message: string;
  language: SupportedLanguage;
  sellerProducts: Product[];
}): ExtractedEntities {
  const normalizedMessage = normalizeText(input.message);
  const budget = extractBudget(normalizedMessage);
  const category = mapTextToCategory(normalizedMessage, input.sellerProducts);
  const exactProduct = findExactProduct(normalizedMessage, input.sellerProducts);
  const preferences = extractPreferences(normalizedMessage, category);
  const focusTerms = preferences.filter((token) => !token.match(/^\d+$/));

  return {
    budget,
    preferences,
    category,
    exactProduct,
    productTerms: preferences,
    focusTerms,
  };
}
