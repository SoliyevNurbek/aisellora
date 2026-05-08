import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { getCategoryKeywords, type SupportedCategory } from "../ai/categoryDetector";

export async function findProductsByCategory(input: {
  sellerId: string;
  category: SupportedCategory;
  budget?: number;
  searchTerms?: string[];
}) {
  const aliases = [input.category, ...getCategoryKeywords(input.category)];
  const searchTerms = input.searchTerms ?? [];

  return prisma.product.findMany({
    where: {
      sellerId: input.sellerId,
      stockStatus: { in: ["in_stock", "low_stock"] },
      ...(input.budget ? { price: { lte: new Prisma.Decimal(input.budget) } } : {}),
      OR: [
        ...aliases.map((value) => ({
          category: {
            equals: value,
            mode: "insensitive" as const,
          },
        })),
        ...searchTerms.flatMap((value) => [
          {
            name: {
              contains: value,
              mode: "insensitive" as const,
            },
          },
          {
            description: {
              contains: value,
              mode: "insensitive" as const,
            },
          },
          {
            tags: {
              has: value.toLowerCase(),
            },
          },
        ]),
      ],
    },
    orderBy: [{ bestseller: "desc" }, { updatedAt: "desc" }],
    take: 10,
  });
}
