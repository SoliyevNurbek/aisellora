import { DeliveryType, OrderStatus, Prisma, Product } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { createAuditLog } from "./audit.service";

type DeliverySettings = {
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  storeAddress?: string | null;
  workingHours?: string | null;
  baseDeliveryFee: Prisma.Decimal;
  freeDeliveryThreshold?: Prisma.Decimal | null;
  estimatedDeliveryTime?: string | null;
  pickupPreparationTime?: string | null;
};

type CustomerInput = {
  sellerId: string;
  telegramUserId: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  phone?: string;
  location?: string;
};

type ProductSnapshot = {
  name: string;
  price: number;
  quantity: number;
};

export async function ensureCustomer(input: CustomerInput) {
  return prisma.customer.upsert({
    where: {
      sellerId_telegramUserId: {
        sellerId: input.sellerId,
        telegramUserId: input.telegramUserId,
      },
    },
    create: {
      sellerId: input.sellerId,
      telegramUserId: input.telegramUserId,
      firstName: input.firstName,
      lastName: input.lastName,
      username: input.username,
      phone: input.phone,
      location: input.location,
      lastMessageAt: new Date(),
    },
    update: {
      firstName: input.firstName,
      lastName: input.lastName,
      username: input.username,
      phone: input.phone ?? undefined,
      location: input.location ?? undefined,
      lastMessageAt: new Date(),
    },
  });
}

export function calculateDeliveryFee(subtotal: Prisma.Decimal, settings: DeliverySettings) {
  if (!settings.deliveryEnabled) {
    return new Prisma.Decimal(0);
  }

  if (settings.freeDeliveryThreshold && subtotal.gte(settings.freeDeliveryThreshold)) {
    return new Prisma.Decimal(0);
  }

  return settings.baseDeliveryFee;
}

export function buildOrderConfirmationMessage(input: {
  language: "uz" | "ru" | "en";
  products: ProductSnapshot[];
  subtotal: Prisma.Decimal;
  deliveryFee: Prisma.Decimal;
  totalPrice: Prisma.Decimal;
  estimatedDeliveryTime?: string | null;
  status: OrderStatus;
  deliveryType: DeliveryType;
}) {
  const productList = input.products
    .map((product) => `${product.name} x${product.quantity} - ${product.price.toFixed(2)}`)
    .join(", ");

  if (input.language === "ru") {
    return `Ваш заказ принят ✅\nТовары: ${productList}\nСумма товаров: ${input.subtotal.toFixed(2)}\nДоставка: ${input.deliveryFee.toFixed(2)}\nИтого: ${input.totalPrice.toFixed(2)}\nПримерное время: ${input.estimatedDeliveryTime ?? "уточняется"}\nСтатус: ${input.status}`;
  }

  if (input.language === "en") {
    return `Your order has been received ✅\nProducts: ${productList}\nSubtotal: ${input.subtotal.toFixed(2)}\nDelivery: ${input.deliveryFee.toFixed(2)}\nTotal: ${input.totalPrice.toFixed(2)}\nEstimated time: ${input.estimatedDeliveryTime ?? "to be confirmed"}\nStatus: ${input.status}`;
  }

  return `Buyurtmangiz qabul qilindi ✅\nMahsulotlar: ${productList}\nMahsulot narxi: ${input.subtotal.toFixed(2)}\nYetkazib berish: ${input.deliveryFee.toFixed(2)}\nJami: ${input.totalPrice.toFixed(2)}\nTaxminiy vaqt: ${input.estimatedDeliveryTime ?? "tez orada aniqlanadi"}\nHolat: ${input.status}`;
}

export async function getLatestRecommendedProducts(sellerId: string, customerId: string) {
  const latestAssistantMessage = await prisma.message.findFirst({
    where: {
      conversation: {
        sellerId,
        customerId,
      },
      role: "assistant",
    },
    orderBy: { createdAt: "desc" },
  });

  const metadata = latestAssistantMessage?.metadata as { recommended_products?: string[] } | null;
  return metadata?.recommended_products ?? [];
}

export async function createOrReplaceOrderDraft(input: {
  sellerId: string;
  customerId: string;
  language: string;
  productNames: string[];
  subtotal: Prisma.Decimal;
  currentStep: string;
  stateExpiresAt?: Date | null;
}) {
  return prisma.orderDraft.upsert({
    where: { customerId: input.customerId },
    create: {
      sellerId: input.sellerId,
      customerId: input.customerId,
      language: input.language,
      productNames: input.productNames,
      subtotal: input.subtotal,
      currentStep: input.currentStep,
      stateExpiresAt: input.stateExpiresAt ?? null,
    },
    update: {
      language: input.language,
      productNames: input.productNames,
      subtotal: input.subtotal,
      currentStep: input.currentStep,
      deliveryType: null,
      customerAddress: null,
      customerLocationLat: null,
      customerLocationLng: null,
      deliveryFee: null,
      estimatedDeliveryTime: null,
      pickupTime: null,
      stateExpiresAt: input.stateExpiresAt ?? null,
    },
  });
}

export async function updateOrderDraft(customerId: string, data: Prisma.OrderDraftUpdateInput) {
  return prisma.orderDraft.update({
    where: { customerId },
    data,
  });
}

export async function clearOrderDraft(customerId: string) {
  await prisma.orderDraft.deleteMany({
    where: { customerId },
  });
}

export async function finalizeOrder(input: {
  sellerId: string;
  customerId: string;
  deliveryType: DeliveryType;
  customerAddress?: string | null;
  customerLocationLat?: number | null;
  customerLocationLng?: number | null;
  deliveryFee: Prisma.Decimal;
  estimatedDeliveryTime?: string | null;
  pickupTime?: string | null;
  subtotal: Prisma.Decimal;
  products: Product[];
}) {
  const totalPrice = input.subtotal.add(input.deliveryFee);
  const productSnapshots: ProductSnapshot[] = input.products.map((product) => ({
    name: product.name,
    price: Number(product.price),
    quantity: 1,
  }));

  const order = await prisma.order.create({
    data: {
      sellerId: input.sellerId,
      customerId: input.customerId,
      deliveryType: input.deliveryType,
      customerAddress: input.customerAddress,
      customerLocationLat: input.customerLocationLat ? new Prisma.Decimal(input.customerLocationLat) : null,
      customerLocationLng: input.customerLocationLng ? new Prisma.Decimal(input.customerLocationLng) : null,
      deliveryFee: input.deliveryFee,
      estimatedDeliveryTime: input.estimatedDeliveryTime,
      pickupTime: input.pickupTime,
      subtotal: input.subtotal,
      totalPrice,
      status: "new",
      products: productSnapshots as Prisma.InputJsonValue,
    },
    include: {
      customer: true,
      seller: {
        include: {
          businessProfile: true,
        },
      },
    },
  });

  return { order, totalPrice, productSnapshots };
}

export async function listOrdersForActor(input: { sellerId?: string; role: "ADMIN" | "SELLER" }) {
  return prisma.order.findMany({
    where: input.role === "ADMIN" ? undefined : { sellerId: input.sellerId },
    include: {
      customer: true,
      seller: {
        include: {
          businessProfile: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateOrderForActor(input: {
  sellerId?: string;
  role: "ADMIN" | "SELLER";
  orderId: string;
  status: OrderStatus;
  estimatedDeliveryTime?: string;
  actor?: {
    userId: string;
    email: string;
    role: "ADMIN" | "SELLER";
  };
}) {
  const order = await prisma.order.findFirst({
    where: input.role === "ADMIN" ? { id: input.orderId } : { id: input.orderId, sellerId: input.sellerId },
  });

  if (!order) {
    return null;
  }

  const updatedOrder = await prisma.order.update({
    where: { id: input.orderId },
    data: {
      status: input.status,
      estimatedDeliveryTime: input.estimatedDeliveryTime ?? order.estimatedDeliveryTime,
    },
    include: {
      customer: true,
      seller: {
        include: {
          businessProfile: true,
        },
      },
    },
  });

  await createAuditLog({
    actor: input.actor,
    action: "order.status_updated",
    targetType: "order",
    targetId: updatedOrder.id,
    sellerId: updatedOrder.sellerId,
    metadata: {
      previousStatus: order.status,
      nextStatus: updatedOrder.status,
      estimatedDeliveryTime: updatedOrder.estimatedDeliveryTime,
    },
  });

  return updatedOrder;
}
