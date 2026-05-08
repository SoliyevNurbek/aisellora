import { prisma } from "../lib/prisma";

export async function getSellerContext(sellerId: string) {
  const seller = await prisma.seller.findUnique({
    where: { id: sellerId },
    include: {
      businessProfile: true,
      products: true,
      faqs: true,
      botConfig: true,
    },
  });

  if (!seller) {
    throw new Error("Seller not found");
  }

  return seller;
}
