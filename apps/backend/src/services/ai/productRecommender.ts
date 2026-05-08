import type { Product } from "@prisma/client";
import { findProductsByCategory } from "../db/productRepository";
import { extractSearchTerms, type SupportedCategory } from "./categoryDetector";

function scoreProduct(product: Product, preferences: string[], searchTerms: string[]) {
  const haystack = `${product.name} ${product.description} ${product.category} ${product.tags.join(" ")}`.toLowerCase();
  const preferenceMatches = preferences.filter((preference) => haystack.includes(preference.toLowerCase())).length;
  const searchTermMatches = searchTerms.filter((term) => haystack.includes(term.toLowerCase())).length;

  return searchTermMatches * 10 + preferenceMatches * 5 + (product.bestseller ? 3 : 0);
}

export async function getProducts(input: {
  sellerId: string;
  category: SupportedCategory;
  budget?: number;
  preferences?: string[];
  message: string;
}) {
  const searchTerms = extractSearchTerms(input.message, input.category);
  const products = await findProductsByCategory({
    sellerId: input.sellerId,
    category: input.category,
    budget: input.budget,
    searchTerms,
  });

  const preferences = input.preferences ?? [];
  const filtered =
    searchTerms.length > 0
      ? products.filter((product) => {
          const haystack = `${product.name} ${product.description} ${product.category}`.toLowerCase();
          return searchTerms.some((term) => haystack.includes(term.toLowerCase()));
        })
      : products;

  const ranked = [...filtered].sort((left, right) => {
    const scoreGap = scoreProduct(right, preferences, searchTerms) - scoreProduct(left, preferences, searchTerms);

    if (scoreGap !== 0) {
      return scoreGap;
    }

    return Number(left.price) - Number(right.price);
  });

  return ranked.slice(0, 3);
}
