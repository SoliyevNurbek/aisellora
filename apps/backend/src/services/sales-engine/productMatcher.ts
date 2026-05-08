import type { Product } from "@prisma/client";
import { mapTextToCategory, similarity, tokenizeNormalizedText, type ExtractedEntities } from "./entityExtractor";
import { normalizeText } from "./languageDetector";

export type ProductMatchResult = {
  category?: string;
  matchedProducts: Product[];
  matchedProductsCount: number;
  unavailableCategory?: string;
  sameCategoryAlternatives: Product[];
};

function productCanonicalCategory(product: Product) {
  return mapTextToCategory(normalizeText(`${product.category} ${product.name} ${product.description} ${product.tags.join(" ")}`), [product]);
}

function productTokenSet(product: Product) {
  return new Set(tokenizeNormalizedText(normalizeText(`${product.name} ${product.category} ${product.description} ${product.tags.join(" ")}`)));
}

function matchFocusTerms(product: Product, entities: ExtractedEntities) {
  if (entities.focusTerms.length === 0) return true;

  const tokens = [...productTokenSet(product)];
  return entities.focusTerms.some((term) => tokens.some((token) => token === term || similarity(term, token) >= 0.9));
}

function scoreProduct(product: Product, entities: ExtractedEntities, normalizedMessage: string) {
  let score = 0;
  const haystack = normalizeText(`${product.name} ${product.category} ${product.description} ${product.tags.join(" ")}`);
  const termMatches = entities.productTerms.filter((term) => haystack.includes(term)).length;
  const focusMatches = entities.focusTerms.filter((term) =>
    [...productTokenSet(product)].some((token) => token === term || similarity(term, token) >= 0.9),
  ).length;

  if (entities.exactProduct?.id === product.id) score += 100;
  if (entities.category && productCanonicalCategory(product) === entities.category) score += 30;
  if (normalizedMessage.includes(normalizeText(product.name))) score += 25;
  score += termMatches * 8;
  score += focusMatches * 14;
  score += product.tags.reduce((sum, tag) => sum + (normalizedMessage.includes(normalizeText(tag)) ? 4 : 0), 0);
  score += similarity(normalizedMessage, normalizeText(product.name)) * 20;

  if (entities.focusTerms.length > 0 && focusMatches === 0 && !normalizedMessage.includes(normalizeText(product.name))) {
    score -= 30;
  }

  if (entities.productTerms.length > 0 && termMatches === 0 && !normalizedMessage.includes(normalizeText(product.name))) {
    score -= 18;
  }

  if (entities.budget !== undefined) {
    const price = Number(product.price);
    if (price <= entities.budget) score += 10;
    else score -= Math.min(20, (price - entities.budget) / Math.max(entities.budget, 1));
  }

  if (product.bestseller) score += 2;
  if (product.stockStatus === "out_of_stock") score -= 100;
  return score;
}

export function matchProducts(input: {
  sellerProducts: Product[];
  entities: ExtractedEntities;
  normalizedMessage: string;
}): ProductMatchResult {
  const sellerProducts = input.sellerProducts.filter((product) => product.stockStatus !== "out_of_stock");
  const canonicalCategory = input.entities.category;

  if (input.entities.exactProduct) {
    return {
      category: canonicalCategory ?? productCanonicalCategory(input.entities.exactProduct),
      matchedProducts: [input.entities.exactProduct],
      matchedProductsCount: 1,
      sameCategoryAlternatives: [],
    };
  }

  const categoryProducts =
    canonicalCategory !== undefined
      ? sellerProducts.filter((product) => productCanonicalCategory(product) === canonicalCategory)
      : sellerProducts;

  if (canonicalCategory && categoryProducts.length === 0) {
    return {
      category: canonicalCategory,
      matchedProducts: [],
      matchedProductsCount: 0,
      unavailableCategory: canonicalCategory,
      sameCategoryAlternatives: [],
    };
  }

  const focusedCategoryProducts =
    canonicalCategory !== undefined && input.entities.focusTerms.length > 0
      ? categoryProducts.filter((product) => matchFocusTerms(product, input.entities))
      : categoryProducts;

  const sameCategoryAlternatives =
    canonicalCategory !== undefined
      ? [...categoryProducts]
          .map((product) => ({
            product,
            score: scoreProduct(product, { ...input.entities, focusTerms: [], productTerms: [] }, input.normalizedMessage),
          }))
          .sort((left, right) => right.score - left.score)
          .map((item) => item.product)
          .filter((product) => {
            if (input.entities.focusTerms.length === 0) return true;
            return input.entities.focusTerms.some((term) =>
              [...productTokenSet(product)].some((token) => token === term || similarity(term, token) >= 0.9),
            );
          })
          .slice(0, 3)
      : [];

  if (canonicalCategory && input.entities.focusTerms.length > 0 && focusedCategoryProducts.length === 0) {
    return {
      category: canonicalCategory,
      matchedProducts: [],
      matchedProductsCount: 0,
      unavailableCategory: canonicalCategory,
      sameCategoryAlternatives,
    };
  }

  const rankingPool = focusedCategoryProducts.length > 0 ? focusedCategoryProducts : categoryProducts;

  const ranked = [...rankingPool]
    .map((product) => ({
      product,
      score: scoreProduct(product, input.entities, input.normalizedMessage),
    }))
    .filter((item) => item.score > 14)
    .sort((left, right) => right.score - left.score)
    .map((item) => item.product)
    .slice(0, 3);

  return {
    category: canonicalCategory,
    matchedProducts: ranked,
    matchedProductsCount: ranked.length,
    unavailableCategory: canonicalCategory && ranked.length === 0 ? canonicalCategory : undefined,
    sameCategoryAlternatives: canonicalCategory && ranked.length === 0 ? sameCategoryAlternatives : [],
  };
}
