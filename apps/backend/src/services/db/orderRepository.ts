import { Prisma, type DeliveryType, type Product } from "@prisma/client";
import { prisma } from "../../lib/prisma";

export async function updateCustomerPhone(customerId: string, phone: string) {
  return prisma.customer.update({
    where: { id: customerId },
    data: { phone },
  });
}

export async function createOrderRecord(input: {
  sellerId: string;
  customerId: string;
  products: Product[];
  deliveryType: DeliveryType;
  customerAddress?: string;
  deliveryFee: Prisma.Decimal;
  estimatedDeliveryTime?: string | null;
}) {
  const subtotal = input.products.reduce((sum, product) => sum.add(product.price), new Prisma.Decimal(0));
  const totalPrice = subtotal.add(input.deliveryFee);
  const productSnapshots = input.products.map((product) => ({
    name: product.name,
    price: Number(product.price),
    quantity: 1,
  }));

  const order = await prisma.order.create({
    data: {
      sellerId: input.sellerId,
      customerId: input.customerId,
      products: productSnapshots as Prisma.InputJsonValue,
      deliveryType: input.deliveryType,
      customerAddress: input.customerAddress,
      deliveryFee: input.deliveryFee,
      estimatedDeliveryTime: input.estimatedDeliveryTime ?? null,
      subtotal,
      totalPrice,
      status: "new",
    },
  });

  return { order, subtotal, totalPrice, productSnapshots };
}
