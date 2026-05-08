import { Prisma } from "@prisma/client";
import type { Customer } from "@prisma/client";
import { calculateDeliveryFee, clearOrderDraft, finalizeOrder } from "../order.service";
import type { SellerProfileContext } from "../ai/types";
import type { SupportedLanguage } from "./languageDetector";
import type { EngineIntent } from "./intentClassifier";
import type { SalesSession } from "./sessionStore";

function parsePhone(message: string) {
  const normalized = message.replace(/[^\d+]/g, "");
  return normalized.length >= 9 ? normalized : null;
}

function parsePayment(message: string) {
  if (/\b(cash|naqd|naqt|нал)\b/i.test(message)) return "cash";
  if (/\b(card|karta|карта|click|payme|stripe)\b/i.test(message)) return "card";
  if (/\b(bank|transfer|перевод|o'tkazma)\b/i.test(message)) return "bank transfer";
  return null;
}

function parseDeliveryMethod(message: string) {
  if (/\b(delivery|yetkazib|доставка|жеткізу)\b/i.test(message)) return "delivery";
  if (/\b(pickup|olib ket|самовывоз)\b/i.test(message)) return "pickup";
  return null;
}

function buildMapLink(profile: SellerProfileContext & { location?: string | null; storeLocationLat?: Prisma.Decimal | null; storeLocationLng?: Prisma.Decimal | null }) {
  if (profile.storeLocationLat && profile.storeLocationLng) {
    return `https://maps.google.com/?q=${profile.storeLocationLat.toString()},${profile.storeLocationLng.toString()}`;
  }

  return profile.location ?? null;
}

function summarizeOrder(language: SupportedLanguage, session: SalesSession) {
  const selected = session.selectedProduct;
  if (!selected) return null;

  const payment = session.paymentMethod ?? "-";
  const phone = session.phone ?? "-";
  const deliveryType = session.deliveryMethod ?? "-";
  const address = session.deliveryMethod === "delivery" ? session.addressText ?? "-" : "-";
  const deliveryFee = session.deliveryFee ?? 0;
  const subtotal = session.subtotal ?? Number(selected.price);
  const total = session.total ?? subtotal + deliveryFee;

  if (language === "ru") {
    return [
      "Краткое подтверждение заказа:",
      `Товар: ${selected.name}`,
      `Цена: ${subtotal.toLocaleString("en-US")}`,
      `Доставка: ${deliveryFee.toLocaleString("en-US")}`,
      `Итого: ${total.toLocaleString("en-US")}`,
      `Телефон: ${phone}`,
      `Оплата: ${payment}`,
      `Способ получения: ${deliveryType}`,
      `Адрес: ${address}`,
      "Подтвердить?",
    ];
  }

  if (language === "en") {
    return [
      "Order summary:",
      `Product: ${selected.name}`,
      `Price: ${subtotal.toLocaleString("en-US")}`,
      `Delivery: ${deliveryFee.toLocaleString("en-US")}`,
      `Total: ${total.toLocaleString("en-US")}`,
      `Phone: ${phone}`,
      `Payment: ${payment}`,
      `Delivery type: ${deliveryType}`,
      `Address/location: ${address}`,
      "Confirm?",
    ];
  }

  if (language === "kk") {
    return [
      "Тапсырыс қорытындысы:",
      `Тауар: ${selected.name}`,
      `Бағасы: ${subtotal.toLocaleString("en-US")}`,
      `Жеткізу: ${deliveryFee.toLocaleString("en-US")}`,
      `Барлығы: ${total.toLocaleString("en-US")}`,
      `Телефон: ${phone}`,
      `Төлем: ${payment}`,
      `Жеткізу түрі: ${deliveryType}`,
      `Мекенжай/локация: ${address}`,
      "Растайсыз ба?",
    ];
  }

  return [
    "Buyurtma qisqacha:",
    `Mahsulot: ${selected.name}`,
    `Narxi: ${subtotal.toLocaleString("en-US")}`,
    `Yetkazib berish: ${deliveryFee.toLocaleString("en-US")}`,
    `Jami: ${total.toLocaleString("en-US")}`,
    `Telefon: ${phone}`,
    `To'lov: ${payment}`,
    `Olish turi: ${deliveryType}`,
    `Manzil/lokatsiya: ${address}`,
    "Tasdiqlaysizmi?",
  ];
}

function refreshOrderTotals(session: SalesSession, sellerProfile: SellerProfileContext) {
  const selected = session.selectedProduct;
  if (!selected) return;

  const subtotal = Number(selected.price);
  const deliveryFee =
    session.deliveryMethod === "delivery"
      ? Number(
          calculateDeliveryFee(new Prisma.Decimal(selected.price), {
            deliveryEnabled: sellerProfile.deliveryEnabled,
            pickupEnabled: sellerProfile.pickupEnabled,
            storeAddress: sellerProfile.storeAddress,
            workingHours: sellerProfile.workingHours,
            baseDeliveryFee: sellerProfile.baseDeliveryFee,
            freeDeliveryThreshold: sellerProfile.freeDeliveryThreshold,
            estimatedDeliveryTime: sellerProfile.estimatedDeliveryTime,
            pickupPreparationTime: null,
          }),
        )
      : 0;

  session.subtotal = subtotal;
  session.deliveryFee = deliveryFee;
  session.total = subtotal + deliveryFee;
}

function nextMissingStep(session: SalesSession) {
  if (!session.selectedProduct) return "missing_product";
  if (!session.deliveryMethod) return "delivery_method";
  if (session.deliveryMethod === "delivery" && !session.addressText && !session.locationLat && !session.locationLng) return "address";
  if (!session.phone) return "phone";
  if (!session.paymentMethod) return "payment";
  return "confirm";
}

function localizedOrderPrompt(language: SupportedLanguage, missingStep: ReturnType<typeof nextMissingStep>) {
  if (missingStep === "delivery_method") {
    if (language === "en") return "How would you like to receive it: delivery or pickup?";
    if (language === "ru") return "Как вам удобнее получить заказ: доставка или самовывоз?";
    if (language === "kk") return "Қалай алған ыңғайлы: жеткізу ме, әлде өзіңіз алып кетесіз бе?";
    return "Qanday qilib olasiz: yetkazib berishmi yoki o'zingiz olib ketasizmi?";
  }

  if (missingStep === "address") {
    if (language === "en") return "Please send the delivery address or share your location.";
    if (language === "ru") return "Отправьте адрес доставки или поделитесь локацией.";
    if (language === "kk") return "Жеткізу мекенжайын немесе локацияны жіберіңіз.";
    return "Yetkazib berish uchun manzilni yoki lokatsiyani yuboring.";
  }

  if (missingStep === "phone") {
    if (language === "en") return "Please send your phone number.";
    if (language === "ru") return "Отправьте номер телефона.";
    if (language === "kk") return "Телефон нөмірін жіберіңіз.";
    return "Telefon raqamingizni yuboring.";
  }

  if (missingStep === "payment") {
    if (language === "en") return "Please choose a payment method: cash, card, or bank transfer.";
    if (language === "ru") return "Выберите способ оплаты: наличные, карта или банковский перевод.";
    if (language === "kk") return "Төлем түрін таңдаңыз: қолма-қол, карта немесе банк аударымы.";
    return "To'lov usulini tanlang: naqd, karta yoki bank o'tkazma.";
  }

  return "";
}

export async function handleOrderState(input: {
  session: SalesSession;
  intent: EngineIntent;
  message: string;
  language: SupportedLanguage;
  customer: Customer;
  sellerId: string;
  sellerProfile: SellerProfileContext & { location?: string | null; storeLocationLat?: Prisma.Decimal | null; storeLocationLng?: Prisma.Decimal | null };
  location?: string;
  locationLat?: number;
  locationLng?: number;
}) {
  const { session } = input;

  if (input.intent === "ORDER_CANCEL") {
    session.orderState = "CANCELLED";
    session.selectedProduct = undefined;
    session.selectedProducts = [];
    session.matchedProducts = [];
    session.deliveryMethod = undefined;
    session.addressText = undefined;
    session.locationLat = undefined;
    session.locationLng = undefined;
    session.phone = undefined;
    session.paymentMethod = undefined;
    session.subtotal = undefined;
    session.deliveryFee = undefined;
    session.total = undefined;
    await clearOrderDraft(input.customer.id);
    return {
      handled: true,
      localReply: input.language === "en" ? "Okay, I cancelled the current order flow." : input.language === "ru" ? "Хорошо, текущий заказ отменил." : input.language === "kk" ? "Жарайды, осы тапсырысты тоқтаттым." : "Mayli, joriy buyurtmani bekor qildim.",
      routeBranch: "order_cancel",
    };
  }

  if (input.location) {
    session.addressText = input.location;
  }
  if (input.locationLat !== undefined) {
    session.locationLat = input.locationLat;
  }
  if (input.locationLng !== undefined) {
    session.locationLng = input.locationLng;
  }
  if (input.customer.phone && !session.phone) {
    session.phone = input.customer.phone;
  }

  const explicitPayment = parsePayment(input.message);
  if (explicitPayment) {
    session.paymentMethod = explicitPayment;
  }

  if (input.intent === "COMPLAINT" && session.orderState !== "IDLE" && session.orderState !== "COMPLETED" && session.orderState !== "CANCELLED") {
    const missingStep = nextMissingStep(session);
    const apology =
      input.language === "en"
        ? "Sorry, I got that wrong. "
        : input.language === "ru"
          ? "Извините, я неправильно понял. "
          : input.language === "kk"
            ? "Кешіріңіз, қате түсіндім. "
            : "Kechirasiz, noto'g'ri tushunibman. ";

    return {
      handled: true,
      routeBranch: "order_complaint_recover",
      localReply: `${apology}${localizedOrderPrompt(input.language, missingStep)}`.trim(),
    };
  }

  if (session.orderState === "IDLE" && input.intent !== "ORDER_INTENT") {
    return { handled: false };
  }

  if (input.intent === "ORDER_INTENT" && session.orderState === "IDLE") {
    if (!session.selectedProduct && session.selectedProducts.length === 1) {
      session.selectedProduct = session.selectedProducts[0];
    }

    if (!session.selectedProduct) {
      return { handled: false };
    }

    session.orderState = "PRODUCT_SELECTED";
  }

  if (session.orderState === "PRODUCT_SELECTED") {
    session.orderState = "WAITING_DELIVERY_METHOD";
  }

  if (session.orderState === "WAITING_DELIVERY_METHOD") {
    const deliveryMethod = session.deliveryMethod ?? parseDeliveryMethod(input.message);
    if (deliveryMethod === "delivery") {
      session.deliveryMethod = "delivery";
      refreshOrderTotals(session, input.sellerProfile);

      if (session.addressText || session.locationLat || session.locationLng) {
        session.orderState = session.phone ? (session.paymentMethod ? "WAITING_CONFIRMATION" : "WAITING_PAYMENT_METHOD") : "WAITING_PHONE";
      } else {
        session.orderState = "WAITING_ADDRESS";
        return {
          handled: true,
          routeBranch: "order_delivery",
          localReply:
            input.language === "en"
              ? "Please send the delivery address or share your location."
              : input.language === "ru"
                ? "Отправьте адрес доставки или поделитесь локацией."
                : input.language === "kk"
                  ? "Жеткізу мекенжайын немесе локацияны жіберіңіз."
                  : "Mayli, manzilni yoki lokatsiyani yuboring.",
        };
      }
    }

    if (deliveryMethod === "pickup") {
      session.deliveryMethod = "pickup";
      refreshOrderTotals(session, input.sellerProfile);
      session.orderState = session.phone ? (session.paymentMethod ? "WAITING_CONFIRMATION" : "WAITING_PAYMENT_METHOD") : "WAITING_PHONE";
      const mapLink = buildMapLink(input.sellerProfile);
      return {
        handled: true,
        routeBranch: "order_pickup",
        localReply:
          input.language === "en"
            ? `Pickup address: ${input.sellerProfile.storeAddress ?? input.sellerProfile.address ?? "not set"}.\nWorking hours: ${input.sellerProfile.workingHours ?? "not set"}.\n${mapLink ? `Map: ${mapLink}\n` : ""}${session.phone ? "Your phone is already saved." : "Please send your phone number for reservation."}`
            : input.language === "ru"
              ? `Адрес самовывоза: ${input.sellerProfile.storeAddress ?? input.sellerProfile.address ?? "не указан"}.\nВремя работы: ${input.sellerProfile.workingHours ?? "не указано"}.\n${mapLink ? `Карта: ${mapLink}\n` : ""}${session.phone ? "Ваш номер уже сохранен." : "Отправьте номер телефона для брони."}`
              : input.language === "kk"
                ? `Алып кету мекенжайы: ${input.sellerProfile.storeAddress ?? input.sellerProfile.address ?? "көрсетілмеген"}.\nЖұмыс уақыты: ${input.sellerProfile.workingHours ?? "көрсетілмеген"}.\n${mapLink ? `Карта: ${mapLink}\n` : ""}${session.phone ? "Телефоныңыз сақталған." : "Бронь үшін телефон нөмірін жіберіңіз."}`
                : `Olib ketish manzili: ${input.sellerProfile.storeAddress ?? input.sellerProfile.address ?? "kiritilmagan"}.\nIsh vaqti: ${input.sellerProfile.workingHours ?? "kiritilmagan"}.\n${mapLink ? `Xarita: ${mapLink}\n` : ""}${session.phone ? "Telefon raqamingiz saqlangan." : "Bron qilish uchun telefon raqamingizni yuboring."}`,
      };
    }

    return {
      handled: true,
      routeBranch: "order_delivery_method_retry",
      localReply:
        input.language === "en"
          ? "How would you like to receive it: delivery or pickup?"
          : input.language === "ru"
            ? "Как вам удобнее получить заказ: доставка или самовывоз?"
            : input.language === "kk"
              ? "Қалай алған ыңғайлы: жеткізу ме, әлде өзіңіз алып кетесіз бе?"
              : "Qanday qilib olasiz: yetkazib berishmi yoki o'zingiz olib ketasizmi?",
    };
  }

  if (session.orderState === "WAITING_ADDRESS") {
    if (input.location || input.locationLat !== undefined || input.locationLng !== undefined) {
      session.orderState = session.phone ? (session.paymentMethod ? "WAITING_CONFIRMATION" : "WAITING_PAYMENT_METHOD") : "WAITING_PHONE";
    } else {
      session.addressText = input.message;
      session.orderState = session.phone ? (session.paymentMethod ? "WAITING_CONFIRMATION" : "WAITING_PAYMENT_METHOD") : "WAITING_PHONE";
    }

    if (session.orderState === "WAITING_PHONE") {
      return {
        handled: true,
        routeBranch: "order_address",
        localReply:
          input.language === "en"
            ? "Address saved. Please send your phone number."
            : input.language === "ru"
              ? "Адрес сохранил. Отправьте номер телефона."
              : input.language === "kk"
                ? "Мекенжай сақталды. Телефон нөмірін жіберіңіз."
                : "Manzilni oldim. Endi telefon raqamingizni yuboring.",
      };
    }
  }

  if (session.orderState === "WAITING_PHONE") {
    const phone = session.phone ?? input.customer.phone ?? parsePhone(input.message);
    if (!phone) {
      return {
        handled: true,
        routeBranch: "order_phone_retry",
        localReply:
          input.language === "en"
            ? "Please send a valid phone number."
            : input.language === "ru"
              ? "Отправьте корректный номер телефона."
              : input.language === "kk"
                ? "Дұрыс телефон нөмірін жіберіңіз."
                : "Telefon raqamingizni to'liq yuboring.",
      };
    }

    session.phone = phone;
    session.orderState = session.paymentMethod ? "WAITING_CONFIRMATION" : "WAITING_PAYMENT_METHOD";

    if (session.orderState === "WAITING_PAYMENT_METHOD") {
      return {
        handled: true,
        routeBranch: "order_phone",
        localReply:
          input.language === "en"
            ? "Saved. How would you like to pay: cash, card, or bank transfer?"
            : input.language === "ru"
              ? "Сохранил. Как вам удобно оплатить: наличными, картой или банковским переводом?"
              : input.language === "kk"
                ? "Сақтадым. Қалай төлейсіз: қолма-қол, карта немесе банк аударымы?"
                : "Oldim. To'lovni qanday qilasiz: naqd, karta yoki bank o'tkazma?",
      };
    }
  }

  if (session.orderState === "WAITING_PAYMENT_METHOD") {
    const paymentMethod = session.paymentMethod ?? parsePayment(input.message);
    if (!paymentMethod) {
      return {
        handled: true,
        routeBranch: "order_payment_retry",
        localReply:
          input.language === "en"
            ? "Please choose a payment method: cash, card, or bank transfer."
            : input.language === "ru"
              ? "Выберите способ оплаты: наличные, карта или банковский перевод."
              : input.language === "kk"
                ? "Төлем түрін таңдаңыз: қолма-қол, карта немесе банк аударымы."
                : "To'lov usulini tanlang: naqd, karta yoki bank o'tkazma.",
      };
    }

    session.paymentMethod = paymentMethod;
    session.orderState = "WAITING_CONFIRMATION";
  }

  if (session.orderState === "WAITING_CONFIRMATION") {
    refreshOrderTotals(session, input.sellerProfile);

    if (input.intent === "ORDER_CONFIRM" || /\b(ha|yes|confirm|tasdiq|да|иә)\b/i.test(input.message)) {
      const selected = session.selectedProduct ?? session.selectedProducts[0];
      if (!selected) {
        return { handled: false };
      }

      const deliveryFee = new Prisma.Decimal(session.deliveryFee ?? 0);
      await finalizeOrder({
        sellerId: input.sellerId,
        customerId: input.customer.id,
        deliveryType: session.deliveryMethod ?? "pickup",
        customerAddress: session.addressText,
        customerLocationLat: session.locationLat,
        customerLocationLng: session.locationLng,
        deliveryFee,
        estimatedDeliveryTime: input.sellerProfile.estimatedDeliveryTime,
        subtotal: new Prisma.Decimal(session.subtotal ?? Number(selected.price)),
        products: [selected],
      });

      session.orderState = "COMPLETED";
      return {
        handled: true,
        routeBranch: "order_complete",
        localReply:
          input.language === "en"
            ? "Your order is confirmed. If needed, I can still help with another product."
            : input.language === "ru"
              ? "Ваш заказ подтвержден. Если нужно, помогу еще с другим товаром."
              : input.language === "kk"
                ? "Тапсырысыңыз расталды. Қаласаңыз, тағы бір тауар бойынша көмектесемін."
                : "Buyurtmangiz qabul qilindi. Xohlasangiz, yana boshqa mahsulot bo'yicha ham yordam beraman.",
      };
    }
  }

  if (session.orderState !== "IDLE" && session.orderState !== "COMPLETED" && session.orderState !== "CANCELLED") {
    refreshOrderTotals(session, input.sellerProfile);
    const missingStep = nextMissingStep(session);

    if (missingStep === "address") {
      session.orderState = "WAITING_ADDRESS";
      return {
        handled: true,
        routeBranch: "order_address_followup",
        localReply: localizedOrderPrompt(input.language, missingStep),
      };
    }

    if (missingStep === "phone") {
      session.orderState = "WAITING_PHONE";
      return {
        handled: true,
        routeBranch: "order_phone_followup",
        localReply: localizedOrderPrompt(input.language, missingStep),
      };
    }

    if (missingStep === "payment") {
      session.orderState = "WAITING_PAYMENT_METHOD";
      return {
        handled: true,
        routeBranch: "order_payment_followup",
        localReply: localizedOrderPrompt(input.language, missingStep),
      };
    }

    if (missingStep === "confirm") {
      session.orderState = "WAITING_CONFIRMATION";
      return {
        handled: true,
        routeBranch: "order_confirmation",
        localReply: summarizeOrder(input.language, session)?.join("\n") ?? "",
        summaryLines: summarizeOrder(input.language, session) ?? [],
      };
    }
  }

  return { handled: false };
}
