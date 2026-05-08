const CATEGORY_KEYWORDS = {
  shoes: ["oyoq kiyim", "krossovka"],
  accessories: ["kepka", "bosh kiyim"],
  electronics: ["telefon", "charger"],
} as const;

const CATEGORY_SEARCH_TERMS = {
  shoes: {
    "oyoq kiyim": ["oyoq kiyim", "shoe", "shoes", "sneaker", "sneakers"],
    krossovka: ["krossovka", "sneaker", "sneakers", "shoe", "shoes"],
  },
  accessories: {
    kepka: ["kepka", "cap", "hat"],
    "bosh kiyim": ["bosh kiyim", "hat", "cap", "beanie"],
  },
  electronics: {
    telefon: ["telefon", "phone", "smartphone", "iphone", "mobile"],
    charger: ["charger", "zaryad", "adapter", "fast charger"],
  },
} as const;

export type SupportedCategory = keyof typeof CATEGORY_KEYWORDS;

export function detectCategory(message: string): SupportedCategory | null {
  const normalized = message.toLowerCase();
  let latestMatch: { category: SupportedCategory; index: number } | null = null;

  for (const category of Object.keys(CATEGORY_KEYWORDS) as SupportedCategory[]) {
    const keywords = CATEGORY_KEYWORDS[category];

    for (const keyword of keywords) {
      const index = normalized.lastIndexOf(keyword);

      if (index !== -1 && (!latestMatch || index >= latestMatch.index)) {
        latestMatch = { category, index };
      }
    }
  }

  return latestMatch?.category ?? null;
}

export function getCategoryKeywords(category: SupportedCategory) {
  return CATEGORY_KEYWORDS[category];
}

export function extractSearchTerms(message: string, category: SupportedCategory) {
  const normalized = message.toLowerCase();
  const termMap = CATEGORY_SEARCH_TERMS[category];
  const terms = new Set<string>();

  for (const [trigger, values] of Object.entries(termMap) as Array<[string, readonly string[]]>) {
    if (normalized.includes(trigger)) {
      values.forEach((value) => terms.add(value));
    }
  }

  return [...terms];
}
