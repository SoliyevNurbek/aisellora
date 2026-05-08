import { Prisma, type Product } from "@prisma/client";
import { calculateDeliveryFee } from "../order.service";
import { createOrderRecord, updateCustomerPhone } from "../db/orderRepository";
import { buildResponse, generateOrderSummary, generatePaymentQueryResponse, generateSmartFallback } from "./responseGenerator";
import type { CustomerContext, Language, SalesEngineResponse, SalesIntent, SellerProfileContext, Session } from "./types";

const CONFIRM_PATTERN = /\b(ha|xa|yes|confirm|tasdiq|ok|mayli|da)\b/i;
const DELIVERY_PATTERN = /\b(1|delivery|yetkazib|dostavka)\b/i;
const PICKUP_PATTERN = /\b(2|pickup|olib ket|samovivoz)\b/i;
const PAYMENT_METHODS = [
  { label: "naqd", pattern: /\b(naqd|cash|nal)\b/i },
  { label: "karta", pattern: /\b(karta|card)\b/i },
  { label: "bank o'tkazma", pattern: /\b(bank o'tkazma|bank otkazma|transfer)\b/i },
] as const;

function isOrderState(state?: Session["state"]) {
  return Boolean(state && ["ORDER", "ORDER_CONFIRM", "WAITING_DELIVERY", "WAITING_LOCATION", "WAITING_PHONE", "WAITING_PAYMENT"].includes(state));
}

function parsePaymentMethod(message: string) {
  return PAYMENT_METHODS.find((item) => item.pattern.test(message))?.label;
}

function parsePhone(message: string) {
  const normalized = message.replace(/[^\d+]/g, "");
  return normalized.length >= 9 ? normalized : null;
}

function selectProductFromMessage(message: string, products: Product[]) {
  const normalized = message.toLowerCase();
  const indexMatch = normalized.match(/\b([1-3])\b/);

  if (indexMatch) {
    return products[Number(indexMatch[1]) - 1] ?? null;
  }

  return products.find((product) => normalized.includes(product.name.toLowerCase())) ?? null;
}

function buildChooseProductReply(language: Language, products: Product[]) {
  const productList = products.map((product, index) => `${index + 1}. ${product.name}`).join("\n");
  const reply =
    language === "en"
      ? `Alright. Which exact option shall we proceed with?\n${productList}`
      : `Mayli. Qaysi variantni olamiz?\n${productList}`;

  return buildResponse({
    reply,
    intent: "ORDER_INTENT",
    language,
    products,
    nextAction: "collect_contact",
    leadScore: 82,
    leadStatus: "hot",
  });
}

export async function handleOrderFlow(input: {
  session: Session;
  message: string;
  language: Language;
  intent: SalesIntent;
  customer: CustomerContext;
  sellerId: string;
  sellerProfile: SellerProfileContext;
}): Promise<SalesEngineResponse | null> {
  const activeOrder = isOrderState(input.session.state);

  if (!activeOrder && input.intent !== "ORDER_INTENT") {
    return null;
  }

  if (!input.session.selectedProducts?.length) {
    return generateSmartFallback(input.language);
  }

  const selectedFromMessage = selectProductFromMessage(input.message, input.session.selectedProducts);
  if (!input.session.selectedProduct && selectedFromMessage) {
    input.session.selectedProduct = selectedFromMessage;
  }

  if (!input.session.selectedProduct) {
    if (input.session.selectedProducts.length === 1) {
      input.session.selectedProduct = input.session.selectedProducts[0];
    } else {
      input.session.state = "ORDER";
      return buildChooseProductReply(input.language, input.session.selectedProducts);
    }
  }

  const product = input.session.selectedProduct;
  if (!product) {
    return generateSmartFallback(input.language);
  }

  if (!activeOrder || input.session.state === "ORDER") {
    input.session.state = "ORDER_CONFIRM";
    return buildResponse({
      reply:
        input.language === "en"
          ? `${product.name} looks like a good choice. Shall we continue with it?`
          : `${product.name} yaxshi tanlov. Shu bo'yicha davom etamizmi?`,
      intent: "ORDER_INTENT",
      language: input.language,
      category: input.session.lastCategory,
      products: [product],
      nextAction: "collect_contact",
      leadScore: 86,
      leadStatus: "hot",
    });
  }

  if (input.session.state === "ORDER_CONFIRM") {
    if (!CONFIRM_PATTERN.test(input.message)) {
      return buildResponse({
        reply:
          input.language === "en"
            ? "If this option works for you, confirm it and I will continue."
            : "Agar shu variant ma'qul bo'lsa, tasdiqlang, keyin davom etamiz.",
        intent: "ORDER_INTENT",
        language: input.language,
        products: [product],
        nextAction: "collect_contact",
        leadScore: 80,
        leadStatus: "hot",
      });
    }

    input.session.state = "WAITING_DELIVERY";
    return buildResponse({
      reply:
        input.language === "en"
          ? "Nice choice. How would you like to receive it:\n1) Delivery\n2) Pickup"
          : "Zo'r tanlov.\nQanday qilib olasiz:\n1) Yetkazib berish\n2) O'zingiz olib ketasiz?",
      intent: "ORDER_INTENT",
      language: input.language,
      products: [product],
      nextAction: "collect_contact",
      leadScore: 88,
      leadStatus: "hot",
    });
  }

  if (input.session.state === "WAITING_DELIVERY") {
    if (DELIVERY_PATTERN.test(input.message)) {
      if (!input.sellerProfile.deliveryEnabled) {
        return buildResponse({
          reply: input.language === "en" ? "Delivery is not available right now. You can choose pickup." : "Hozir yetkazib berish yoqilmagan. Xohlasangiz, olib ketish variantini qilamiz.",
          intent: "ORDER_INTENT",
          language: input.language,
          products: [product],
          nextAction: "collect_contact",
        });
      }

      input.session.deliveryType = "delivery";
      input.session.state = "WAITING_LOCATION";
      return buildResponse({
        reply: input.language === "en" ? "Please send the delivery address." : "Mayli, manzilni yozib yuboring.",
        intent: "ORDER_INTENT",
        language: input.language,
        products: [product],
        nextAction: "collect_contact",
      });
    }

    if (PICKUP_PATTERN.test(input.message)) {
      input.session.deliveryType = "pickup";
      input.session.state = "WAITING_PHONE";
      return buildResponse({
        reply: input.language === "en" ? "Please send your phone number." : "Mayli, telefon raqamingizni yuboring.",
        intent: "ORDER_INTENT",
        language: input.language,
        products: [product],
        nextAction: "collect_contact",
      });
    }

    return buildResponse({
      reply: input.language === "en" ? "Please choose delivery or pickup." : "Birini tanlab yuboring: yetkazib berish yoki olib ketish.",
      intent: "ORDER_INTENT",
      language: input.language,
      products: [product],
      nextAction: "collect_contact",
    });
  }

  if (input.session.state === "WAITING_LOCATION") {
    input.session.deliveryAddress = input.message;
    input.session.state = "WAITING_PHONE";

    return buildResponse({
      reply: input.language === "en" ? "Now please send your phone number." : "Endi telefon raqamingizni yuboring.",
      intent: "ORDER_INTENT",
      language: input.language,
      products: [product],
      nextAction: "collect_contact",
    });
  }

  if (input.session.state === "WAITING_PHONE") {
    const phone = input.customer.phone ?? parsePhone(input.message);

    if (!phone) {
      return buildResponse({
        reply: input.language === "en" ? "Please send a valid phone number so I can finish the order." : "Telefon raqamingizni to'liq yuboring, shunda buyurtmani yakunlaymiz.",
        intent: "ORDER_INTENT",
        language: input.language,
        products: [product],
        nextAction: "collect_contact",
      });
    }

    input.session.phone = phone;
    await updateCustomerPhone(input.customer.id, phone);
    input.session.state = "WAITING_PAYMENT";

    const deliveryFee =
      input.session.deliveryType === "delivery"
        ? calculateDeliveryFee(new Prisma.Decimal(product.price), {
            deliveryEnabled: input.sellerProfile.deliveryEnabled,
            pickupEnabled: input.sellerProfile.pickupEnabled,
            storeAddress: input.sellerProfile.storeAddress,
            workingHours: input.sellerProfile.workingHours,
            baseDeliveryFee: input.sellerProfile.baseDeliveryFee,
            freeDeliveryThreshold: input.sellerProfile.freeDeliveryThreshold,
            estimatedDeliveryTime: input.sellerProfile.estimatedDeliveryTime,
            pickupPreparationTime: null,
          })
        : new Prisma.Decimal(0);

    return buildResponse({
      reply: generateOrderSummary({
        language: input.language,
        product,
        deliveryType: input.session.deliveryType ?? "pickup",
        deliveryAddress: input.session.deliveryAddress,
        deliveryFee,
        paymentPrompt: true,
      }),
      intent: "ORDER_INTENT",
      language: input.language,
      products: [product],
      nextAction: "collect_contact",
      leadScore: 92,
      leadStatus: "hot",
    });
  }

  if (input.session.state === "WAITING_PAYMENT") {
    if (input.intent === "PAYMENT_QUERY") {
      return generatePaymentQueryResponse(input.language);
    }

    const paymentMethod = parsePaymentMethod(input.message);
    if (!paymentMethod) {
      return buildResponse({
        reply: input.language === "en" ? "How would you like to pay: cash, card, or bank transfer?" : "To'lovni qanday qilasiz: naqd, karta yoki bank o'tkazma?",
        intent: "ORDER_INTENT",
        language: input.language,
        products: [product],
        nextAction: "collect_contact",
      });
    }

    const deliveryFee =
      input.session.deliveryType === "delivery"
        ? calculateDeliveryFee(new Prisma.Decimal(product.price), {
            deliveryEnabled: input.sellerProfile.deliveryEnabled,
            pickupEnabled: input.sellerProfile.pickupEnabled,
            storeAddress: input.sellerProfile.storeAddress,
            workingHours: input.sellerProfile.workingHours,
            baseDeliveryFee: input.sellerProfile.baseDeliveryFee,
            freeDeliveryThreshold: input.sellerProfile.freeDeliveryThreshold,
            estimatedDeliveryTime: input.sellerProfile.estimatedDeliveryTime,
            pickupPreparationTime: null,
          })
        : new Prisma.Decimal(0);

    await createOrderRecord({
      sellerId: input.sellerId,
      customerId: input.customer.id,
      products: [product],
      deliveryType: input.session.deliveryType ?? "pickup",
      customerAddress: input.session.deliveryAddress,
      deliveryFee,
      estimatedDeliveryTime: input.sellerProfile.estimatedDeliveryTime,
    });

    input.session.state = "COMPLETED";
    return buildResponse({
      reply:
        input.language === "en"
          ? `Your order is confirmed.\nProduct: ${product.name}\nPayment: ${paymentMethod}`
          : `Buyurtmangizni qabul qildim.\nMahsulot: ${product.name}\nTo'lov: ${paymentMethod}`,
      intent: "ORDER_INTENT",
      language: input.language,
      category: input.session.lastCategory,
      products: [product],
      nextAction: "close_sale",
      leadScore: 98,
      leadStatus: "ordered",
    });
  }

  return null;
}
