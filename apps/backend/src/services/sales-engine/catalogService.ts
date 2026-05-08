import type { Product } from "@prisma/client";
import { normalizeText, type SupportedLanguage } from "./languageDetector";
import { localizeCategoryName, mapTextToCategory } from "./entityExtractor";

export type CatalogCategory = {
  key: string;
  label: string;
  examples: string[];
};

export function buildCatalog(products: Product[], language: SupportedLanguage): CatalogCategory[] {
  const buckets = new Map<string, CatalogCategory>();

  for (const product of products) {
    const key = mapTextToCategory(normalizeText(product.category), [product]) ?? normalizeText(product.category);
    const existing: CatalogCategory = buckets.get(key) ?? {
      key,
      label: localizeCategoryName(key, language),
      examples: [],
    };

    if (existing.examples.length < 2) {
      existing.examples.push(product.name);
    }

    buckets.set(key, existing);
  }

  return [...buckets.values()];
}

export function catalogLabels(products: Product[], language: SupportedLanguage) {
  return buildCatalog(products, language).map((item) => item.label);
}
